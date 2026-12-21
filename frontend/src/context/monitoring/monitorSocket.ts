import { io } from "socket.io-client";
import type { Socket } from "socket.io-client";
import { Alert, AuthenticatedIdentity, ServerError } from "../../types";
import { frontendEnvironment } from "../../config/environment";

const SOCKET_PATH = frontendEnvironment.socketPath;

export interface MonitorSocketHandlers {
	onNewAlert(data: Alert): void;
	onAudioReady(data: Alert): void;
	onExistingAlerts(data: Alert[]): void;
	onConnect(): void;
	onDisconnect(): void;
	onConnectError(): void;
	onTemporaryUnavailable(): void;
	onSessionEnded(data: { reason?: string }): void;
	onMonitoringUnavailable(): void;
	onServerError(data: { message: ServerError["message"]; time: string }): void;
	onResetAlerts(): void;
}

export interface MonitorSocketOptions {
	identity: AuthenticatedIdentity;
	monitorClientId: number | null;
	tabId: string;
	isCurrent(): boolean;
	handlers: MonitorSocketHandlers;
}

export interface MonitorSocketConnection {
	socket: Socket;
	cleanup(): void;
}

/**
 * One authenticated tenant-scoped Socket.IO connection with explicit cleanup.
 * Generation checks are supplied by the lifecycle hook so stale sockets cannot
 * update the compatibility facade after a scope change or logout.
 */
export function connectMonitorSocket(options: MonitorSocketOptions): MonitorSocketConnection {
	const socket = io(`${window.location.origin}/monitor`, {
		path: SOCKET_PATH,
		transports: ["polling", "websocket"],
		withCredentials: true,
		auth: { monitorTabId: options.tabId },
	});
	let temporaryReconnectTimer: ReturnType<typeof setTimeout> | undefined;

	const current = (): boolean => options.isCurrent();
	const reconnectAfterTemporaryFailure = (): void => {
		if (temporaryReconnectTimer !== undefined) return;
		socket.disconnect();
		temporaryReconnectTimer = setTimeout(() => {
			temporaryReconnectTimer = undefined;
			if (current()) socket.connect();
		}, 2000);
	};

	socket.on("new-alert", (data: Alert) => {
		if (current()) options.handlers.onNewAlert({ ...data, audio: data.audio ?? "" });
	});
	socket.on("alert-audio-ready", (data: Alert) => {
		if (current()) options.handlers.onAudioReady(data);
	});
	socket.on("existing-alerts", (data: Alert[]) => {
		if (current() && Array.isArray(data)) {
			options.handlers.onExistingAlerts(data.map((alert) => ({ ...alert, audio: alert.audio ?? "" })));
		}
	});
	socket.on("connect", () => {
		if (current()) options.handlers.onConnect();
	});
	socket.on("disconnect", () => {
		if (current()) options.handlers.onDisconnect();
	});
	socket.on("connect_error", () => {
		if (current()) options.handlers.onConnectError();
	});
	socket.on("monitoring-temporary-unavailable", () => {
		if (current()) {
			options.handlers.onTemporaryUnavailable();
			reconnectAfterTemporaryFailure();
		}
	});
	socket.on("session-ended", (data: { reason?: string }) => {
		if (current()) options.handlers.onSessionEnded(data);
	});
	socket.on("monitoring-unavailable", () => {
		if (current()) options.handlers.onMonitoringUnavailable();
	});
	socket.on("server-error", (data: { message: ServerError["message"]; time: string }) => {
		if (current()) options.handlers.onServerError(data);
	});
	socket.on("reset-alerts", () => {
		if (current()) options.handlers.onResetAlerts();
	});

	return {
		socket,
		cleanup: () => {
			if (temporaryReconnectTimer !== undefined) clearTimeout(temporaryReconnectTimer);
			socket.removeAllListeners();
			socket.disconnect();
		},
	};
}
