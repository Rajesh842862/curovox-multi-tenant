import crypto from "crypto";
import { EventEmitter } from "events";
import { AuthenticatedIdentity } from "../auth/auth.types";
import { LogoutReason, SessionRepository } from "./session.types";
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
	if (!token) return null;
	const sessionId = hashSessionToken(token);
	const identity = await repository.findActiveSession(sessionId, now);
	if (!identity) return null;
	await repository.touchSession(sessionId, now);
	return identity;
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
