import { Pool, RowDataPacket } from "mysql2/promise";
import { Server, Socket } from "socket.io";
import { SessionRepository } from "./session.types";
import {
	authenticateSessionResult,
	hashSessionToken,
	sessionEvents,
	sessionFailureToSocketReason,
} from "./sessionService";
import { errorContext } from "../config/errorContext";
import { logger } from "../config/logger";

const cookieValue = (header: string | undefined): string | undefined =>
	(header ?? "").split(";").map((part) => part.trim())
		.find((part) => part.startsWith("curovox_session="))?.slice("curovox_session=".length);

/**
 * Presence is isolated from the monitoring namespace. It carries no alerts or
 * audio; only revalidated Super Admin sockets receive refresh notifications.
 */
export function installPresenceNamespace(io: Server, sessions: SessionRepository, pool: Pool) {
	const namespace = io.of("/presence");

	const notifyAdministrators = () => {
		for (const socket of namespace.sockets.values()) {
			if (!socket.data.ready || socket.data.identity.role !== "super_admin") continue;
			void authenticateSessionResult(sessions, socket.data.token).then((authentication) => {
				if (!authentication.authenticated) {
					end(socket, sessionFailureToSocketReason(authentication.reason));
				} else if (authentication.identity.role !== "super_admin") {
					socket.disconnect(true);
				} else if (socket.connected && socket.data.ready) {
					socket.emit("presence-changed");
				}
			}).catch((error) => {
				logger.warn({
					...errorContext(error),
					event: "presence_revalidation_failed",
					operation: "notify_administrators",
					socketId: socket.id,
				}, "Presence revalidation failed; disconnecting socket");
				reportTemporaryFailure(socket);
			});
		}
	};

	const end = (socket: Socket, reason: string) => {
		socket.emit("session-ended", { reason });
		socket.disconnect(true);
	};

	const reportTemporaryFailure = (socket: Socket): void => {
		if (socket.connected) socket.emit("presence-temporary-unavailable");
	};

	namespace.use((socket, next) => {
		const token = cookieValue(socket.handshake.headers.cookie);
		void authenticateSessionResult(sessions, token).then((authentication) => {
			if (!authentication.authenticated || !token) { next(new Error("Unauthorized")); return; }
			socket.data.identity = authentication.identity;
			socket.data.token = token;
			socket.data.sessionId = hashSessionToken(token);
			socket.data.ready = false;
			next();
		}).catch((error) => {
			logger.warn({
				...errorContext(error),
				event: "presence_authentication_failed",
				operation: "presence_handshake",
				socketId: socket.id,
			}, "Presence authentication failed");
			next(new Error("Unauthorized"));
		});
	});

	namespace.on("connection", (socket) => {
		let expiryTimer: ReturnType<typeof setTimeout> | undefined;
		socket.on("disconnect", () => {
			if (expiryTimer) clearTimeout(expiryTimer);
			if (socket.data.ready && socket.data.identity.role === "user") notifyAdministrators();
		});
		// Revalidate after registration: a revocation during the handshake may
		// have happened before this socket existed in the namespace.
		void (async () => {
			const authentication = await authenticateSessionResult(sessions, socket.data.token);
			if (!authentication.authenticated || !socket.connected) {
				if (socket.connected && !authentication.authenticated) {
					end(socket, sessionFailureToSocketReason(authentication.reason));
				}
				return;
			}
			const [rows] = await pool.execute<RowDataPacket[]>(
				`SELECT TIMESTAMPDIFF(MICROSECOND, UTC_TIMESTAMP(6), expires_at) AS remaining_us
				 FROM user_sessions WHERE session_id = ? AND session_status = 'active'`,
				[socket.data.sessionId]
			);
			const remaining = Number(rows[0]?.remaining_us ?? 0);
			if (!socket.connected) return;
			if (remaining > 0) expiryTimer = setTimeout(() => end(socket, "session_expired"), Math.ceil(remaining / 1000));
			// Check again after the expiry query in case revocation raced with it.
			const currentAuthentication = await authenticateSessionResult(sessions, socket.data.token);
			if (!currentAuthentication.authenticated || !socket.connected) {
				if (socket.connected && !currentAuthentication.authenticated) {
					end(socket, sessionFailureToSocketReason(currentAuthentication.reason));
				}
				return;
			}
			if (remaining <= 0) { end(socket, "session_expired"); return; }
			socket.data.identity = currentAuthentication.identity;
			socket.data.ready = true;
			if (currentAuthentication.identity.role === "user") notifyAdministrators();
			else socket.emit("presence-changed");
		})().catch((error) => {
			logger.error({
				...errorContext(error),
				event: "presence_initialization_failed",
				operation: "presence_connection",
				socketId: socket.id,
			}, "Presence initialization failed; disconnecting socket");
			reportTemporaryFailure(socket);
		});
	});

	const bySession = (id: string) => {
		for (const socket of namespace.sockets.values()) if (socket.data.sessionId === id) end(socket, "manual_logout");
	};
	const byUser = (id: number, reason = "force_logout") => {
		for (const socket of namespace.sockets.values()) if (socket.data.identity.id === id) end(socket, reason);
	};
	const byClient = (id: number) => {
		for (const socket of namespace.sockets.values()) if (socket.data.identity.clientId === id) end(socket, "client_inactive");
	};
	const authorizationChanged = (id: number) => {
		for (const socket of namespace.sockets.values()) {
			if (!socket.data.ready || socket.data.identity.id !== id || socket.data.identity.role !== "user") continue;
			void authenticateSessionResult(sessions, socket.data.token).then((authentication) => {
				if (!authentication.authenticated) end(socket, sessionFailureToSocketReason(authentication.reason));
				else if (socket.connected && socket.data.ready) socket.emit("authorization-changed");
			}).catch((error) => {
				logger.warn({
					...errorContext(error),
					event: "presence_authorization_refresh_failed",
					operation: "presence_authorization_refresh",
					socketId: socket.id,
				}, "Presence authorization refresh failed; disconnecting socket");
				reportTemporaryFailure(socket);
			});
		}
	};
	sessionEvents.on("session-revoked", bySession);
	sessionEvents.on("user-revoked", byUser);
	sessionEvents.on("client-revoked", byClient);
	sessionEvents.on("user-authorization-changed", authorizationChanged);

	return {
		onlineUserIds: (): number[] => [...new Set(
			[...namespace.sockets.values()]
				.filter((socket) => socket.data.ready && socket.data.identity.role === "user")
				.map((socket) => socket.data.identity.id as number)
		)],
		dispose: () => {
			sessionEvents.off("session-revoked", bySession);
			sessionEvents.off("user-revoked", byUser);
			sessionEvents.off("client-revoked", byClient);
			sessionEvents.off("user-authorization-changed", authorizationChanged);
			namespace.disconnectSockets(true);
		},
	};
}
