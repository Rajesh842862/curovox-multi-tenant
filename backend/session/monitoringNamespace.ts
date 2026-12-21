import { Pool, RowDataPacket } from "mysql2/promise";
import { Server, Socket } from "socket.io";
import { isEndCallType } from "../service/alertState";
import { TenantMonitoringEngine } from "../service/tenantMonitoringEngine";
import { generateAudioFilename } from "../service/ttsService";
import { NcbEspData } from "../types";
import { MonitoringSelectionStore } from "./monitoringSelection";
import { SessionRepository } from "./session.types";
import {
	authenticateSessionResult,
	hashSessionToken,
	sessionEvents,
	sessionFailureToSocketReason,
} from "./sessionService";
import { errorContext } from "../config/errorContext";
import { logger } from "../config/logger";
import type { ServerErrorPayload } from "../types";

const sessionCookie = (header?: string): string | undefined =>
	(header ?? "").split(";").map((part) => part.trim())
		.find((part) => part.startsWith("curovox_session="))?.slice("curovox_session=".length);

/** Attach the audio URL a tenant-scoped client is allowed to request. */
const withAudio = (
	event: NcbEspData & { client_code?: string | null },
	audioReady = false,
): NcbEspData & { client_code?: string | null; audio: string; audioReady: boolean } => {
	const canAnnounce = !isEndCallType(event.callType) &&
		typeof event.room === "string" && typeof event.device_type === "string" &&
		typeof event.callType === "string";
	return {
		...event,
		audio: canAnnounce ? `/audio/${generateAudioFilename(
			event.room, event.device_type, event.callType, event.placeType
		)}` : "",
		audioReady,
	};
};

/**
 * Authenticated monitoring boundary. The namespace is intentionally separate
 * from presence. Every emission is preceded by a session, tenant and active
 * client revalidation so a stale socket can never receive another tenant's
 * alerts or audio notification.
 */
export function installMonitoringNamespace(
	io: Server,
	sessions: SessionRepository,
	pool: Pool,
	engine: TenantMonitoringEngine,
	selections: MonitoringSelectionStore,
	isAudioReady: (event: NcbEspData) => Promise<boolean>,
) {
	const namespace = io.of("/monitor");

	const clearSelection = (socket: Socket) => {
		const sessionId = socket.data.sessionId as string | undefined;
		const tabId = socket.data.tabId as string | undefined;
		if (sessionId && tabId) selections.remove(sessionId, tabId);
	};

	const stop = (socket: Socket, reason: string) => {
		clearSelection(socket);
		socket.data.generation++;
		socket.data.clientId = null;
		socket.data.pendingClientId = null;
		socket.emit("session-ended", { reason });
		socket.disconnect(true);
	};

	const reportTemporaryFailure = (socket: Socket): void => {
		if (!socket.connected || socket.data.temporaryUnavailable) return;
		socket.data.temporaryUnavailable = true;
		socket.emit("monitoring-temporary-unavailable");
	};

	/**
	 * Serialize per-socket emissions. Authorization queries may finish out of
	 * order, so the tenant and generation are checked again immediately before
	 * the payload is sent.
	 */
	const deliver = (socket: Socket, clientId: number, emit: () => void) => {
		const generation = socket.data.generation;
		const previous: Promise<void> = socket.data.deliveryQueue ?? Promise.resolve();
		socket.data.deliveryQueue = previous.then(async () => {
			if (!socket.connected || generation !== socket.data.generation || socket.data.clientId !== clientId) return;
			const authentication = await authenticateSessionResult(sessions, socket.data.token);
			if (!authentication.authenticated) {
				if (socket.connected) stop(socket, sessionFailureToSocketReason(authentication.reason));
				return;
			}
			socket.data.temporaryUnavailable = false;
			const [clients] = await pool.execute<RowDataPacket[]>(
				"SELECT id FROM clients WHERE id = ? AND status = 'active'", [clientId]
			);
			if (!socket.connected || generation !== socket.data.generation || socket.data.clientId !== clientId) return;
			if (!clients.length || (
				authentication.identity.role === "user" &&
				authentication.identity.clientId !== clientId
			)) {
				socket.data.generation++;
				socket.data.clientId = null;
				socket.emit("monitoring-unavailable");
				return;
			}
			emit();
		}).catch((error) => {
			logger.error({
				...errorContext(error),
				event: "monitoring_delivery_validation_failed",
				operation: "monitoring_delivery",
				socketId: socket.id,
				clientId,
			}, "Monitoring delivery validation failed");
			reportTemporaryFailure(socket);
		});
	};

	const deliverToClient = (clientId: number, emit: (socket: Socket) => void) => {
		for (const socket of namespace.sockets.values()) {
			if (socket.data.clientId !== clientId) continue;
			deliver(socket, clientId, () => emit(socket));
		}
	};

	namespace.use((socket, next) => {
		const token = sessionCookie(socket.handshake.headers.cookie);
		void authenticateSessionResult(sessions, token).then((authentication) => {
			if (!token || !authentication.authenticated) { next(new Error("Unauthorized")); return; }
			socket.data.token = token;
			socket.data.sessionId = hashSessionToken(token);
			const tabId = socket.handshake.auth?.monitorTabId;
			if (typeof tabId !== "string" || tabId.length < 1 || tabId.length > 128) {
				next(new Error("Unauthorized"));
				return;
			}
			socket.data.tabId = tabId;
			socket.data.identity = authentication.identity;
			socket.data.generation = 0;
			socket.data.clientId = null;
			socket.data.pendingClientId = null;
			socket.data.temporaryUnavailable = false;
			next();
		}).catch((error) => {
			logger.warn({
				...errorContext(error),
				event: "monitoring_authentication_failed",
				operation: "monitoring_handshake",
				socketId: socket.id,
			}, "Monitoring authentication failed");
			next(new Error("Unauthorized"));
		});
	});

	const select = async (socket: Socket, requested: number | null) => {
		const generation = ++socket.data.generation;
		const previousClient = socket.data.clientId as number | null;
		if (previousClient) selections.remove(socket.data.sessionId, socket.data.tabId);
		socket.data.clientId = null;
		socket.data.pendingClientId = requested;
		const currentAuthentication = await authenticateSessionResult(sessions, socket.data.token);
		if (!currentAuthentication.authenticated) {
			stop(socket, sessionFailureToSocketReason(currentAuthentication.reason));
			return;
		}
		const current = currentAuthentication.identity;
		if (!socket.connected || generation !== socket.data.generation) return;
		const clientId = current.role === "user" ? current.clientId : requested;
		if (!clientId || !Number.isSafeInteger(clientId) || clientId < 1 ||
			(current.role === "user" && requested !== null && requested !== clientId)) {
			if (socket.connected && generation === socket.data.generation) socket.emit("monitoring-unavailable");
			return;
		}
		socket.data.pendingClientId = clientId;
		const [clients] = await pool.execute<RowDataPacket[]>(
			"SELECT id FROM clients WHERE id = ? AND status = 'active'", [clientId]
		);
		await engine.waitForIdle();
		const revalidatedAuthentication = await authenticateSessionResult(sessions, socket.data.token);
		if (!revalidatedAuthentication.authenticated) {
			stop(socket, sessionFailureToSocketReason(revalidatedAuthentication.reason));
			return;
		}
		const revalidated = revalidatedAuthentication.identity;
		if (!socket.connected || generation !== socket.data.generation) return;
		if (!clients.length || !engine.isReady() ||
			(revalidated.role === "user" && revalidated.clientId !== clientId)) {
			socket.data.pendingClientId = null;
			socket.emit("monitoring-unavailable");
			return;
		}
		socket.data.identity = revalidated;
		socket.data.clientId = clientId;
		socket.data.pendingClientId = null;
		if (revalidated.role === "super_admin") selections.add(socket.data.sessionId, socket.data.tabId, clientId);
		const snapshot = await Promise.all(engine.snapshot(clientId).map(async (event) =>
			withAudio(
				event,
				!isEndCallType(event.callType) && await isAudioReady(event),
			)
		));
		if (!socket.connected || generation !== socket.data.generation) return;
		socket.emit("existing-alerts", snapshot);
	};

	namespace.on("connection", (socket) => {
		let expiryTimer: ReturnType<typeof setTimeout> | undefined;
		socket.on("disconnect", () => {
			if (expiryTimer) clearTimeout(expiryTimer);
			clearSelection(socket);
		});
		socket.on("select-client", (clientId: unknown) => {
			if (socket.data.identity.role !== "super_admin" || !Number.isSafeInteger(clientId) || Number(clientId) <= 0) {
				socket.emit("monitoring-unavailable");
				return;
			}
			void select(socket, Number(clientId)).catch((error) => {
				logger.error({
					...errorContext(error),
					event: "monitoring_client_selection_failed",
					operation: "monitoring_select_client",
					socketId: socket.id,
					clientId: Number(clientId),
				}, "Monitoring client selection failed");
				reportTemporaryFailure(socket);
			});
		});
		void (async () => {
			const [rows] = await pool.execute<RowDataPacket[]>(
				`SELECT TIMESTAMPDIFF(MICROSECOND, UTC_TIMESTAMP(6), expires_at) AS remaining_us
				 FROM user_sessions WHERE session_id = ? AND session_status = 'active'`, [socket.data.sessionId]
			);
			const remaining = Number(rows[0]?.remaining_us ?? 0);
			if (!socket.connected) return;
			if (remaining > 0) {
				expiryTimer = setTimeout(() => stop(socket, "session_expired"), Math.ceil(remaining / 1000));
			}
			const currentAuthentication = await authenticateSessionResult(sessions, socket.data.token);
			if (!currentAuthentication.authenticated) {
				stop(socket, sessionFailureToSocketReason(currentAuthentication.reason));
				return;
			}
			if (remaining <= 0) { stop(socket, "session_expired"); return; }
			if (currentAuthentication.identity.role === "user") await select(socket, null);
		})().catch((error) => {
			logger.error({
				...errorContext(error),
				event: "monitoring_initialization_failed",
				operation: "monitoring_connection",
				socketId: socket.id,
			}, "Monitoring initialization failed");
			reportTemporaryFailure(socket);
		});
	});

	const bySession = (id: string) => {
		for (const socket of namespace.sockets.values()) if (socket.data.sessionId === id) stop(socket, "manual_logout");
	};
	const byUser = (id: number, reason = "force_logout") => {
		for (const socket of namespace.sockets.values()) if (socket.data.identity.id === id) stop(socket, reason);
	};
	const byClient = (id: number) => {
		for (const socket of namespace.sockets.values()) {
			if (socket.data.identity.clientId === id) stop(socket, "client_inactive");
			else if (socket.data.clientId === id || socket.data.pendingClientId === id) {
				if (socket.data.sessionId && socket.data.tabId) selections.remove(socket.data.sessionId, socket.data.tabId);
				socket.data.generation++;
				socket.data.clientId = null;
				socket.data.pendingClientId = null;
				socket.emit("monitoring-unavailable");
			}
		}
	};
	const unsubscribe = engine.subscribe((clientId, event) => {
		deliverToClient(clientId, (socket) => socket.emit("new-alert", withAudio(event)));
	});
	sessionEvents.on("session-revoked", bySession);
	sessionEvents.on("user-revoked", byUser);
	sessionEvents.on("client-revoked", byClient);
	return {
		/** Notify only sockets currently scoped to the reset client. */
		notifyReset: (clientId: number) => deliverToClient(clientId, (socket) => socket.emit("reset-alerts")),
		/** Deliver a generated audio notification to the authorized tenant only. */
		notifyAudioReady: (clientId: number, alert: NcbEspData & { client_code?: string | null }) =>
			deliverToClient(clientId, (socket) => socket.emit("alert-audio-ready", withAudio(alert, true))),
		/** Deliver an audio operational error to the authorized tenant only. */
		notifyAudioError: (clientId: number, message: ServerErrorPayload) =>
			deliverToClient(clientId, (socket) => socket.emit("server-error", {
				success: false,
				message,
				time: new Date(),
			})),
		dispose: () => {
			unsubscribe();
			sessionEvents.off("session-revoked", bySession);
			sessionEvents.off("user-revoked", byUser);
			sessionEvents.off("client-revoked", byClient);
			namespace.disconnectSockets(true);
		},
	};
}
