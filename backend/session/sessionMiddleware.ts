import crypto from "crypto";
import { Request, Response, NextFunction } from "express";
import { AuthenticatedIdentity } from "../auth/auth.types";
import { authenticateSession } from "./sessionService";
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

const parseCookies = (header: string | undefined): Record<string, string> =>
	Object.fromEntries(
		(header ?? "").split(";").filter(Boolean).map((part) => {
			const index = part.indexOf("=");
			return [part.slice(0, index).trim(), decodeURIComponent(part.slice(index + 1).trim())];
		})
	);

export const getSessionToken = (req: Request): string | undefined =>
	parseCookies(req.headers.cookie)[SESSION_COOKIE];

export const requireSession = (repository: SessionRepository) =>
	async (req: Request, res: Response, next: NextFunction): Promise<void> => {
		const token = getSessionToken(req);
		const identity = await authenticateSession(repository, token);
		if (!identity) {
			res.status(401).json(apiError({ code: "AUTHENTICATION_REQUIRED", message: "Authentication required." }));
			return;
		}
		req.authenticatedIdentity = identity;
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
