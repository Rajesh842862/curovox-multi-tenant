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
		socket.on("presence-changed", () => {
			if (role === "super_admin") void queryClient.invalidateQueries({ queryKey: ["users"] });
		});
		const refreshIdentity = () => {
			void fetch("/api/auth/me", { credentials: "include" }).then(async (response) => {
				if (response.status === 401) {
					if (active && isCurrentSessionGeneration(generation)) {
						setIdentity(null);
						dispatchSessionEnded({ generation, reason: "session_expired" });
					}
					return;
				}
				if (!response.ok) return;
				const payload = await response.json() as { identity?: AuthenticatedIdentity };
				if (active && payload.identity) setIdentity(payload.identity);
			}).catch(() => {});
		};
		socket.on("authorization-changed", () => {
			if (role === "user") refreshIdentity();
		});
		// A session may be revoked before the namespace handshake completes.
		// Recheck authentication rather than leaving a stale signed-in view.
		socket.on("connect_error", refreshIdentity);
		socket.on("session-ended", (data: { reason?: string }) => {
			if (!active || !isCurrentSessionGeneration(generation)) return;
			if (data.reason === "manual_logout") return;
			setIdentity(null);
			dispatchSessionEnded({ generation, reason: data.reason ?? "session_expired" });
		});
		return () => { active = false; socket.disconnect(); };
	}, [userId, role, queryClient, setIdentity]);

	return null;
}
