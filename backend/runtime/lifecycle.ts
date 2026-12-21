import { Server } from "socket.io";
import { disconnectClientSockets } from "../session/clientSocketRevocation";
import { sessionEvents, authenticateSession } from "../session/sessionService";
import { SessionRepository } from "../session/session.types";
import { TenantMonitoringEngine } from "../service/tenantMonitoringEngine";
import { errorContext } from "../config/errorContext";
import { logger } from "../config/logger";

export interface RuntimeLifecycleOptions {
	io: Server;
	sessions: SessionRepository;
	engine: TenantMonitoringEngine;
	pollIntervalMs: number;
	sessionValidationIntervalMs: number;
	isShuttingDown(): boolean;
	onTenantAudioRecovery(clientId?: number): void;
	onTenantPollingReady(ready: boolean): void;
	onDatabaseConnectionReady(ready: boolean): void;
}

export function createRuntimeLifecycle(options: RuntimeLifecycleOptions) {
	let pollingTimer: NodeJS.Timeout | undefined;
	let polling = false;

	const startTenantPolling = async (): Promise<void> => {
		while (!options.isShuttingDown()) {
			try {
				await options.engine.initialize();
				options.onTenantPollingReady(false);
				break;
			} catch (error) {
				options.onTenantPollingReady(false);
				options.onDatabaseConnectionReady(false);
				logger.error({
					...errorContext(error),
					event: "tenant_monitoring_initialization_failed",
					operation: "tenant_monitoring_initialize",
				}, "Tenant monitoring initialization failed; retrying");
				await new Promise<void>((resolve) => setTimeout(resolve, options.pollIntervalMs));
			}
		}
		if (options.isShuttingDown()) return;

		options.onTenantAudioRecovery();
		const poll = () => {
			if (polling || options.isShuttingDown()) return;
			polling = true;
			void options.engine.poll().then(() => {
				options.onTenantPollingReady(true);
				options.onDatabaseConnectionReady(true);
			}, (error) => {
				options.onTenantPollingReady(false);
				options.onDatabaseConnectionReady(false);
				logger.error({
					...errorContext(error),
					event: "tenant_monitoring_poll_failed",
					operation: "tenant_monitoring_poll",
				}, "Tenant monitoring poll failed; cursor will be retried");
			}).finally(() => { polling = false; });
		};
		pollingTimer = setInterval(poll, options.pollIntervalMs);
		poll();
	};

	const bySession = (id: string) => {
		for (const socket of options.io.sockets.sockets.values()) {
			if (socket.data.sessionId === id) {
				socket.emit("session-ended", { reason: "manual_logout" });
				socket.disconnect(true);
			}
		}
	};
	const byUser = (id: number, reason = "force_logout") => {
		for (const socket of options.io.sockets.sockets.values()) {
			if (socket.data.identity?.id === id) {
				socket.emit("session-ended", { reason });
				socket.disconnect(true);
			}
		}
	};
	const byClient = (id: number) => {
		disconnectClientSockets(options.io, id);
		void options.engine.deactivate(id).catch((error) =>
			logger.error({ event: "tenant_state_invalidation_failed", clientId: id, err: error }, "Tenant state invalidation failed")
		);
	};
	const onClientActivated = (id: number) => {
		void options.engine.reactivate(id)
			.then((restored) => { if (restored) options.onTenantAudioRecovery(id); })
			.catch((error) =>
				logger.error({ event: "tenant_state_recovery_failed", clientId: id, err: error }, "Tenant state recovery failed")
			);
	};
	const onUserRevoked = (id: number, reason = "force_logout") => byUser(id, reason);

	sessionEvents.on("session-revoked", bySession);
	sessionEvents.on("user-revoked", onUserRevoked);
	sessionEvents.on("client-revoked", byClient);
	sessionEvents.on("client-activated", onClientActivated);

	const sessionValidationTimer = setInterval(() => {
		for (const socket of options.io.sockets.sockets.values()) {
			const sessionCookie = socket.handshake.headers.cookie
				?.split(";")
				.map((part) => part.trim())
				.find((part) => part.startsWith("curovox_session="))
				?.split("=")
				.slice(1)
				.join("=");
			void authenticateSession(options.sessions, sessionCookie).then((identity) => {
				if (!identity) {
					socket.emit("session-ended", { reason: "session_expired" });
					socket.disconnect(true);
				}
			}).catch((error) => {
				logger.error({
					...errorContext(error),
					event: "socket_session_revalidation_failed",
					operation: "socket_session_revalidation",
					socketId: socket.id,
				}, "Socket session revalidation failed; disconnecting socket");
				socket.disconnect(true);
			});
		}
	}, options.sessionValidationIntervalMs);

	return {
		startTenantPolling,
		dispose(): void {
			if (pollingTimer) clearInterval(pollingTimer);
			clearInterval(sessionValidationTimer);
			sessionEvents.off("session-revoked", bySession);
			sessionEvents.off("user-revoked", onUserRevoked);
			sessionEvents.off("client-revoked", byClient);
			sessionEvents.off("client-activated", onClientActivated);
		},
	};
}
