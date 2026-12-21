import { useCallback, useEffect, useMemo, useState } from "react";
import { SessionContext } from "./SessionContext";
import type { AuthenticatedIdentity } from "../types";
import {
	advanceSessionGeneration,
	dispatchSessionEnded,
	isCurrentSessionGeneration,
	type SessionEndedDetail,
} from "./sessionLifecycle";
import { apiRequest, ApiError } from "../api/client";

export const SessionProvider = ({ children }: { children: React.ReactNode }) => {
	const [expiresAt, setExpiresAt] = useState<Date | null>(null);
	const [identity, setIdentity] = useState<AuthenticatedIdentity | null>(null);
	const [authLoading, setAuthLoading] = useState(true);
	const [sessionRestoreError, setSessionRestoreError] = useState<string | null>(null);
	const [sessionEnded, setSessionEnded] = useState(false);

	useEffect(() => {
		const onSessionEnded = (event: Event) => {
			const detail = (event as CustomEvent<SessionEndedDetail>).detail;
			if (detail?.generation !== undefined && !isCurrentSessionGeneration(detail.generation)) return;
			if (detail?.manualLogout) return;
			setExpiresAt(null);
			// Keep this above every route so a revoked session is never masked
			// by Audio Locked, Code Blue or stale page content.
			setSessionEnded(true);
		};
		window.addEventListener("curovox:session-ended", onSessionEnded);
		return () => window.removeEventListener("curovox:session-ended", onSessionEnded);
	}, []);

	useEffect(() => {
		let cancelled = false;
		void apiRequest<{ identity?: AuthenticatedIdentity }>("/api/auth/me")
			.then((payload) => {
				if (!payload.identity) throw new Error("Unable to restore your session.");
				setSessionRestoreError(null);
				return payload;
			})
			.then((payload) => {
				if (!cancelled) setIdentity(payload.identity ?? null);
			})
			.catch((error: unknown) => {
				if (!cancelled) {
					if (error instanceof ApiError && error.status === 401) setSessionRestoreError(null);
					else setSessionRestoreError("Unable to restore your session. Please try again.");
					setIdentity(null);
				}
			})
			.finally(() => {
				if (!cancelled) setAuthLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, []);

	const login = useCallback(async (input: {
		mode: "super_admin" | "client";
		email: string;
		password: string;
		clientCode?: string;
	}) => {
		const payload = await apiRequest<{
			identity?: AuthenticatedIdentity;
			expiresAt?: string;
		}>("/api/auth/login", {
			method: "POST",
			body: JSON.stringify(input),
		});
		if (!payload.identity) throw new Error("Unable to sign in.");
		const loginGeneration = advanceSessionGeneration();
		if (!isCurrentSessionGeneration(loginGeneration)) throw new Error("Sign-in was superseded.");
		setSessionEnded(false);
		setSessionRestoreError(null);
		setIdentity(payload.identity);
		if (payload.expiresAt) setExpiresAt(new Date(payload.expiresAt));
	}, []);

	const logout = useCallback(async () => {
		await apiRequest("/api/auth/logout", { method: "POST" });
		const logoutGeneration = advanceSessionGeneration();
		setIdentity(null);
		setExpiresAt(null);
		dispatchSessionEnded({ generation: logoutGeneration, manualLogout: true, reason: "manual_logout" });
		// An intentional logout returns to the sign-in form rather than the
		// "session ended" notice.
		setSessionEnded(false);
		setSessionRestoreError(null);
	}, []);

	const value = useMemo(() => ({
		expiresAt,
		identity,
		authLoading,
		sessionRestoreError,
		sessionEnded,
		setSessionExpiry: (value: string | Date) => setExpiresAt(new Date(value)),
		setIdentity,
		clearSession: () => {
			setIdentity(null);
			setExpiresAt(null);
			setSessionEnded(false);
		},
		login,
		logout,
	}), [authLoading, expiresAt, identity, sessionEnded, sessionRestoreError, login, logout]);

	return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
};
