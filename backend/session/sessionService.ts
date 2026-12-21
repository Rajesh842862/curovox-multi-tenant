import crypto from "crypto";
import { EventEmitter } from "events";
import { AuthenticatedIdentity } from "../auth/auth.types";
import {
	LogoutReason,
	SessionAuthenticationFailure,
	SessionAuthenticationResult,
	SessionRepository,
} from "./session.types";
import { environment } from "../config/environment";

export const SESSION_DURATION_MS = environment.SESSION_DURATION_DAYS * 24 * 60 * 60 * 1000;
export const sessionEvents = new EventEmitter();
export const createSessionToken = (): string => crypto.randomBytes(32).toString("base64url");
export const hashSessionToken = (token: string): string =>
	crypto.createHash("sha256").update(token, "utf8").digest("hex");

export const createSession = async (
	repository: SessionRepository,
	user: AuthenticatedIdentity,
	verifiedPasswordHash: string,
	now = new Date()
): Promise<{ token: string; expiresAt: Date }> => {
	const token = createSessionToken();
	const expiresAt = new Date(now.getTime() + SESSION_DURATION_MS);
	await repository.createSession({
		sessionId: hashSessionToken(token),
		userId: user.id,
		loginAt: now,
		expiresAt,
		verifiedPasswordHash,
	});
	return { token, expiresAt };
};

export const authenticateSession = async (
	repository: SessionRepository,
	token: string | undefined,
	now = new Date()
): Promise<AuthenticatedIdentity | null> => {
	const result = await authenticateSessionResult(repository, token, now);
	return result.authenticated ? result.identity : null;
};

export const authenticateSessionResult = async (
	repository: SessionRepository,
	token: string | undefined,
	now = new Date()
): Promise<SessionAuthenticationResult> => {
	if (!token) return { authenticated: false, reason: "missing" };
	const sessionId = hashSessionToken(token);
	const result = await repository.findActiveSession(sessionId, now);
	if (!result.authenticated) return result;
	await repository.touchSession(sessionId, now);
	return result;
};

export const sessionFailureToSocketReason = (reason: SessionAuthenticationFailure): string => {
	switch (reason) {
		case "expired":
			return "session_expired";
		case "revoked":
		case "logged_out":
			return "session_revoked";
		case "user_inactive":
			return "user_inactive";
		case "client_inactive":
			return "client_inactive";
		default:
			return "session_invalid";
	}
};

export const revokeSession = (
	repository: SessionRepository,
	token: string | undefined,
	reason: LogoutReason,
	now = new Date()
): Promise<boolean> =>
	token
		? repository.logoutSession(hashSessionToken(token), reason, now).then((revoked) => {
			if (revoked) sessionEvents.emit("session-revoked", hashSessionToken(token));
			return revoked;
		})
		: Promise.resolve(false);

export const revokeAllUserSessions = async (
	repository: SessionRepository,
	userId: number,
	reason: LogoutReason = "force_logout",
	now = new Date()
): Promise<number> => {
	const count = await repository.revokeUserSessions(userId, reason, now);
	if (count > 0) sessionEvents.emit("user-revoked", userId, reason);
	return count;
};
