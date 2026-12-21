import { useEffect, useRef } from "react";
import type { Socket } from "socket.io-client";
import { Alert, AuthenticatedIdentity, ConnectionStatus, ServerError } from "../../types";
import { connectMonitorSocket } from "./monitorSocket";
import { getSessionGeneration } from "../sessionLifecycle";

export interface MonitoringLifecycleOptions {
	authLoading: boolean;
	identity: AuthenticatedIdentity | null;
	monitorClientId: number | null;
	tabId: string;
	socketRef: React.MutableRefObject<Socket | null>;
	setAlerts(alerts: Alert[]): void;
	setConnectionStatus(status: ConnectionStatus): void;
	setServerError(error: ServerError | null): void;
	clearAudioReadiness(): void;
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
export function useMonitoringLifecycle(options: MonitoringLifecycleOptions): void {
	const monitorGenerationRef = useRef(0);

	useEffect(() => {
		if (options.authLoading || !options.identity ||
			(options.identity.role === "super_admin" && !options.monitorClientId)) {
			options.socketRef.current?.disconnect();
			options.socketRef.current = null;
			options.setAlerts([]);
			options.setConnectionStatus("connecting");
			return;
		}

		const generation = ++monitorGenerationRef.current;
		const sessionGeneration = getSessionGeneration();
		const connection = connectMonitorSocket({
			identity: options.identity,
			monitorClientId: options.monitorClientId,
			tabId: options.tabId,
			isCurrent: () => generation === monitorGenerationRef.current && options.socketRef.current === connection.socket,
			handlers: {
				onNewAlert: options.handleNewAlert,
				onAudioReady: options.handleAudioReady,
				onExistingAlerts: options.handleExistingAlerts,
				onConnect: () => options.onConnect(options.identity!, options.monitorClientId, connection.socket),
				onDisconnect: () => {
					options.setAlerts([]);
					options.clearAudioReadiness();
					options.setConnectionStatus("disconnected");
				},
				onConnectError: () => {
					options.setConnectionStatus("disconnected");
					options.setServerError({
						message: {
							type: "MONITORING_CONNECTION_FAILED",
							code: "MONITORING_CONNECTION_FAILED",
							message: "Monitoring connection unavailable. Retrying...",
						},
						time: new Date(),
					});
				},
				onTemporaryUnavailable: options.onTemporaryUnavailable,
				onSessionEnded: (data) => options.onSessionEnded(data, sessionGeneration),
				onMonitoringUnavailable: options.onMonitoringUnavailable,
				onServerError: (data) => {
					options.setServerError({ message: data.message, time: new Date(data.time) });
					setTimeout(() => options.setServerError(null), 6000);
				},
				onResetAlerts: options.onResetAlerts,
			},
		});
		options.socketRef.current = connection.socket;

		return () => {
			// eslint-disable-next-line react-hooks/exhaustive-deps
			monitorGenerationRef.current++;
			options.setAlerts([]);
			connection.cleanup();
			if (options.socketRef.current === connection.socket) options.socketRef.current = null;
		};
		// Handlers are intentionally supplied by the compatibility facade.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [options.authLoading, options.identity?.id, options.identity?.role, options.monitorClientId]);
}
