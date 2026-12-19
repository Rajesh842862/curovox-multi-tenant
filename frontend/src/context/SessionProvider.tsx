import { useCallback, useEffect, useMemo, useState } from "react";
import { SessionContext } from "./SessionContext";
import type { AuthenticatedIdentity } from "../types";
import {
	advanceSessionGeneration,
	dispatchSessionEnded,
	isCurrentSessionGeneration,
	type SessionEndedDetail,
} from "./sessionLifecycle";
import { readResponseError } from "../api/errorResponse";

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
		void fetch("/api/auth/me", { credentials: "include" })
			.then(async (response) => {
				if (response.status === 401) {
					setSessionRestoreError(null);
					return null;
				}
				if (!response.ok) throw await readResponseError(response, "Unable to restore your session.");
				const payload = await response.json() as { identity?: AuthenticatedIdentity };
				if (!payload.identity) throw new Error("Unable to restore your session.");
				setSessionRestoreError(null);
				return payload.identity;
			})
			.then((restoredIdentity) => {
				if (!cancelled) setIdentity(restoredIdentity);
			})
			.catch(() => {
				if (!cancelled) {
					setIdentity(null);
					setSessionRestoreError("Unable to restore your session. Please try again.");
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
		const response = await fetch("/api/auth/login", {
			method: "POST",
			headers: { "Content-Type": "application/json" },
			credentials: "include",
			body: JSON.stringify(input),
		});
		if (!response.ok) {
			const loginError = await readResponseError(response, "Unable to sign in.") as Error & {
				status?: number;
				retryAfter?: string | null;
			};
			if (response.status === 429) loginError.retryAfter = response.headers.get("Retry-After");
			loginError.status = response.status;
			throw loginError;
		}
		let payload: {
			identity?: AuthenticatedIdentity;
			expiresAt?: string;
		};
		try {
			payload = await response.json() as typeof payload;
		} catch {
			throw new Error("Unable to sign in.");
		}
		if (!response.ok || !payload.identity) {
			throw new Error("Unable to sign in.");
		}
		const loginGeneration = advanceSessionGeneration();
		if (!isCurrentSessionGeneration(loginGeneration)) throw new Error("Sign-in was superseded.");
		setSessionEnded(false);
		setSessionRestoreError(null);
		setIdentity(payload.identity);
		if (payload.expiresAt) setExpiresAt(new Date(payload.expiresAt));
	}, []);

	const logout = useCallback(async () => {
		const csrfCookie = document.cookie
			.split("; ")
			.find((cookie) => cookie.startsWith("curovox_csrf="))
			?.split("=")[1];
		const response = await fetch("/api/auth/logout", {
			method: "POST",
			headers: csrfCookie ? { "x-csrf-token": decodeURIComponent(csrfCookie) } : undefined,
			credentials: "include",
		});
		if (!response.ok) throw new Error("Unable to logout.");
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
