import crypto from "crypto";
import { Request, Response, NextFunction } from "express";
import { AuthenticatedIdentity } from "../auth/auth.types";
import { authenticateSessionResult } from "./sessionService";
import { SessionRepository } from "./session.types";
import { apiError } from "../middleware/apiError";

export const SESSION_COOKIE = "curovox_session";
export const CSRF_COOKIE = "curovox_csrf";
export const CSRF_HEADER = "x-csrf-token";

declare global {
	namespace Express {
		interface Request {
			authenticatedIdentity?: AuthenticatedIdentity;
			sessionToken?: string;
		}
	}
}

export const parseCookies = (header: string | undefined): Record<string, string> => {
	const cookies: Record<string, string> = {};
	for (const part of (header ?? "").split(";")) {
		const trimmed = part.trim();
		const index = trimmed.indexOf("=");
		if (index <= 0) continue;
		const name = trimmed.slice(0, index).trim();
		try {
			cookies[name] = decodeURIComponent(trimmed.slice(index + 1).trim());
		} catch {
			// Malformed cookie values are untrusted input. Ignore them so the
			// request fails through normal authentication/CSRF checks.
		}
	}
	return cookies;
};

export const getSessionToken = (req: Request): string | undefined =>
	parseCookies(req.headers.cookie)[SESSION_COOKIE];

export const requireSession = (repository: SessionRepository) =>
	async (req: Request, res: Response, next: NextFunction): Promise<void> => {
		const token = getSessionToken(req);
		const result = await authenticateSessionResult(repository, token);
		if (!result.authenticated) {
			res.status(401).json(apiError({ code: "AUTHENTICATION_REQUIRED", message: "Authentication required." }));
			return;
		}
		req.authenticatedIdentity = result.identity;
		req.sessionToken = token;
		next();
	};

export const requireCsrf = (req: Request, res: Response, next: NextFunction): void => {
	const cookies = parseCookies(req.headers.cookie);
	const expected = cookies[CSRF_COOKIE];
	const received = req.header(CSRF_HEADER);
	if (!expected || !received || expected.length !== received.length ||
		!cryptoSafeEqual(expected, received)) {
		res.status(403).json(apiError({ code: "CSRF_VALIDATION_FAILED", message: "CSRF validation failed." }));
		return;
	}
	next();
};

const cryptoSafeEqual = (left: string, right: string): boolean => {
	if (Buffer.byteLength(left) !== Buffer.byteLength(right)) return false;
	return crypto.timingSafeEqual(Buffer.from(left), Buffer.from(right));
};

export const cookieOptions = (secure: boolean) => ({
	httpOnly: true,
	secure,
	sameSite: "lax" as const,
	path: "/",
});
