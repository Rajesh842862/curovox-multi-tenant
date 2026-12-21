import { AuthenticatedIdentity } from "../auth/auth.types";

export type SessionStatus = "active" | "logged_out" | "revoked" | "expired";
export type LogoutReason =
	| "manual_logout"
	| "force_logout"
	| "password_reset"
	| "user_inactive"
	| "client_inactive"
	| "session_expired";

export type SessionAuthenticationFailure =
	| "missing"
	| "invalid"
	| "logged_out"
	| "revoked"
	| "expired"
	| "user_inactive"
	| "client_inactive";

export type SessionAuthenticationResult =
	| { authenticated: true; identity: AuthenticatedIdentity }
	| { authenticated: false; reason: SessionAuthenticationFailure };

export interface SessionRecord {
	sessionId: string;
	userId: number;
	loginAt: Date;
	lastActivityAt: Date;
	expiresAt: Date;
	logoutAt: Date | null;
	sessionStatus: SessionStatus;
	logoutReason: LogoutReason | null;
}

export interface SessionRepository {
	createSession(session: {
		sessionId: string;
		userId: number;
		loginAt: Date;
		expiresAt: Date;
		verifiedPasswordHash: string;
	}): Promise<void>;
	findActiveSession(sessionId: string, now: Date): Promise<SessionAuthenticationResult>;
	touchSession(sessionId: string, now: Date): Promise<void>;
	logoutSession(sessionId: string, reason: LogoutReason, now: Date): Promise<boolean>;
	revokeUserSessions(userId: number, reason: LogoutReason, now: Date): Promise<number>;
	expireSession(sessionId: string, now: Date): Promise<void>;
}
