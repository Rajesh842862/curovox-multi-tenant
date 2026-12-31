import { useCallback, useEffect, useLayoutEffect, useRef } from "react";
import type { Socket } from "socket.io-client";
import { Alert, AuthenticatedIdentity, ConnectionStatus, ServerError } from "../../types";
import { connectMonitorSocket, type MonitorSocketConnection } from "./monitorSocket";
import { getSessionGeneration } from "../sessionLifecycle";

export interface MonitoringLifecycleOptions {
	authLoading: boolean;
	identity: AuthenticatedIdentity | null;
	monitorClientId: number | null;
	tabId: string;
	setAlerts(alerts: Alert[]): void;
	setConnectionStatus(status: ConnectionStatus): void;
	setServerError: React.Dispatch<React.SetStateAction<ServerError | null>>;
	invalidateAudio(): void;
	handleNewAlert(data: Alert): void;
	handleAudioReady(data: Alert): void;
	handleExistingAlerts(data: Alert[]): void;
	onSessionEnded(data: { reason?: string }, sessionGeneration: number): void;
	onMonitoringUnavailable(): void;
	onResetAlerts(): void;
	onConnect(identity: AuthenticatedIdentity, monitorClientId: number | null, socket: Socket): void;
	onTemporaryUnavailable(): void;
}

/**
 * Owns the authenticated monitoring socket lifecycle. The provider remains the
 * compatibility facade while this hook owns generation and cleanup guarantees.
 */
export interface MonitoringLifecycleHandle {
	socketRef: React.MutableRefObject<Socket | null>;
	disconnect(): void;
}

export function useMonitoringLifecycle(options: MonitoringLifecycleOptions): MonitoringLifecycleHandle {
	const socketRef = useRef<Socket | null>(null);
	const connectionRef = useRef<{
		connection: MonitorSocketConnection;
		deactivate(): void;
	} | null>(null);
	const latestOptionsRef = useRef(options);
	const serverErrorTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
	const { authLoading, identity, monitorClientId, tabId } = options;
	const identityPresent = identity !== null;
	const identityId = identity?.id;
	const identityRole = identity?.role;
	const identityClientId = identity?.clientId;

	useLayoutEffect(() => {
		latestOptionsRef.current = options;
	}, [options]);

	const disconnect = useCallback((): void => {
		const activeConnection = connectionRef.current;
		connectionRef.current = null;
		socketRef.current = null;
		activeConnection?.deactivate();
		activeConnection?.connection.cleanup();
		if (serverErrorTimerRef.current !== null) {
			clearTimeout(serverErrorTimerRef.current);
			serverErrorTimerRef.current = null;
		}
	}, []);

	useEffect(() => {
		if (authLoading || !identityPresent || !identityRole || (identityRole === "super_admin" && !monitorClientId)) {
			disconnect();
			latestOptionsRef.current.setAlerts([]);
			latestOptionsRef.current.setConnectionStatus("connecting");
			return;
		}

		const sessionGeneration = getSessionGeneration();
		let connectionIsActive = true;
		const connection = connectMonitorSocket({
			monitorClientId,
			tabId,
			isCurrent: () => {
				const currentOptions = latestOptionsRef.current;
				return connectionIsActive &&
					socketRef.current === connection.socket &&
					currentOptions.authLoading === authLoading &&
					currentOptions.identity?.id === identityId &&
					currentOptions.identity?.role === identityRole &&
					currentOptions.identity?.clientId === identityClientId &&
					currentOptions.monitorClientId === monitorClientId &&
					currentOptions.tabId === tabId;
			},
			handlers: {
				onNewAlert: (data) => latestOptionsRef.current.handleNewAlert(data),
				onAudioReady: (data) => latestOptionsRef.current.handleAudioReady(data),
				onExistingAlerts: (data) => latestOptionsRef.current.handleExistingAlerts(data),
				onConnect: () => {
					const currentOptions = latestOptionsRef.current;
					if (currentOptions.identity) {
						currentOptions.onConnect(currentOptions.identity, currentOptions.monitorClientId, connection.socket);
					}
				},
				onDisconnect: () => {
					latestOptionsRef.current.setAlerts([]);
					latestOptionsRef.current.invalidateAudio();
					latestOptionsRef.current.setConnectionStatus("disconnected");
				},
				onConnectError: () => {
					latestOptionsRef.current.invalidateAudio();
					latestOptionsRef.current.setConnectionStatus("disconnected");
					if (serverErrorTimerRef.current !== null) {
						clearTimeout(serverErrorTimerRef.current);
						serverErrorTimerRef.current = null;
					}
					latestOptionsRef.current.setServerError({
						message: {
							type: "MONITORING_CONNECTION_FAILED",
							code: "MONITORING_CONNECTION_FAILED",
							message: "Monitoring connection unavailable. Retrying...",
						},
						time: new Date(),
					});
				},
				onTemporaryUnavailable: () => latestOptionsRef.current.onTemporaryUnavailable(),
				onSessionEnded: (data) => latestOptionsRef.current.onSessionEnded(data, sessionGeneration),
				onMonitoringUnavailable: () => latestOptionsRef.current.onMonitoringUnavailable(),
				onServerError: (data) => {
					const currentError: ServerError = { message: data.message, time: new Date(data.time) };
					latestOptionsRef.current.setServerError(currentError);
					if (serverErrorTimerRef.current !== null) clearTimeout(serverErrorTimerRef.current);
					serverErrorTimerRef.current = setTimeout(() => {
						serverErrorTimerRef.current = null;
						const currentOptions = latestOptionsRef.current;
						const sameScope = connectionIsActive &&
							socketRef.current === connection.socket &&
							currentOptions.authLoading === authLoading &&
							currentOptions.identity?.id === identityId &&
							currentOptions.identity?.role === identityRole &&
							currentOptions.identity?.clientId === identityClientId &&
							currentOptions.monitorClientId === monitorClientId &&
							currentOptions.tabId === tabId;
						if (sameScope) {
							currentOptions.setServerError((previous) => previous === currentError ? null : previous);
						}
					}, 6000);
				},
				onResetAlerts: () => latestOptionsRef.current.onResetAlerts(),
			},
		});
		connectionRef.current = {
			connection,
			deactivate: () => { connectionIsActive = false; },
		};
		socketRef.current = connection.socket;

		return () => {
			if (connectionRef.current?.connection === connection) {
				connectionIsActive = false;
				connectionRef.current = null;
				if (socketRef.current === connection.socket) socketRef.current = null;
			} else {
				connectionIsActive = false;
			}
			if (serverErrorTimerRef.current !== null) {
				clearTimeout(serverErrorTimerRef.current);
				serverErrorTimerRef.current = null;
			}
			latestOptionsRef.current.setAlerts([]);
			connection.cleanup();
		};
	}, [authLoading, identityPresent, identityClientId, identityId, identityRole, monitorClientId, tabId, disconnect]);

	return { socketRef, disconnect };
}
