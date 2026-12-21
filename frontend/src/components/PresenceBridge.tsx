import { useEffect } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { io } from "socket.io-client";
import { useSession } from "../context/SessionContext";
import type { AuthenticatedIdentity } from "../types";
import {
	dispatchSessionEnded,
	getSessionGeneration,
	isCurrentSessionGeneration,
} from "../context/sessionLifecycle";
import { frontendEnvironment } from "../config/environment";
import { apiRequest, ApiError } from "../api/client";

/** Presence is separate from monitoring and never subscribes to alert events. */
export default function PresenceBridge() {
	const { identity, setIdentity } = useSession();
	const queryClient = useQueryClient();
	const userId = identity?.id;
	const role = identity?.role;

	useEffect(() => {
		if (!userId || !role) return;
		let active = true;
		const generation = getSessionGeneration();
		// The deployment prefix belongs to the transport path, not the namespace.
		const origin = new URL(frontendEnvironment.serverAppUrl || "/", window.location.origin).origin;
		const socket = io(`${origin}/presence`, {
			path: frontendEnvironment.socketPath,
			withCredentials: true,
		});
		let temporaryReconnectTimer: ReturnType<typeof setTimeout> | undefined;
		const reconnectAfterTemporaryFailure = (): void => {
			if (temporaryReconnectTimer !== undefined) return;
			socket.disconnect();
			temporaryReconnectTimer = setTimeout(() => {
				temporaryReconnectTimer = undefined;
				if (active && isCurrentSessionGeneration(generation)) socket.connect();
			}, 2000);
		};
		socket.on("presence-changed", () => {
			if (role === "super_admin") void queryClient.invalidateQueries({ queryKey: ["users"] });
		});
		const refreshIdentity = () => {
			void apiRequest<{ identity?: AuthenticatedIdentity }>("/api/auth/me").then((payload) => {
				if (!payload.identity) {
					if (active && isCurrentSessionGeneration(generation)) {
						setIdentity(null);
						dispatchSessionEnded({ generation, reason: "session_expired" });
					}
					return;
				}
				if (active && payload.identity) setIdentity(payload.identity);
			}).catch((error: unknown) => {
				if (error instanceof ApiError && error.status === 401 && active && isCurrentSessionGeneration(generation)) {
					setIdentity(null);
					dispatchSessionEnded({ generation, reason: "session_expired" });
				}
			});
		};
		socket.on("authorization-changed", () => {
			if (role === "user") refreshIdentity();
		});
		// A session may be revoked before the namespace handshake completes.
		// Recheck authentication rather than leaving a stale signed-in view.
		socket.on("connect_error", refreshIdentity);
		socket.on("presence-temporary-unavailable", reconnectAfterTemporaryFailure);
		socket.on("session-ended", (data: { reason?: string }) => {
			if (!active || !isCurrentSessionGeneration(generation)) return;
			if (data.reason === "manual_logout") return;
			setIdentity(null);
			dispatchSessionEnded({ generation, reason: data.reason ?? "session_expired" });
		});
		return () => {
			active = false;
			if (temporaryReconnectTimer !== undefined) clearTimeout(temporaryReconnectTimer);
			socket.disconnect();
		};
	}, [userId, role, queryClient, setIdentity]);

	return null;
}
