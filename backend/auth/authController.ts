import crypto from "crypto";
import { Request, Response } from "express";
import { ZodError } from "zod";
import { environment } from "../config/environment";
import { logger } from "../config/logger";
import { apiError } from "../middleware/apiError";
import { SessionRepository } from "../session/session.types";
import { cookieOptions, CSRF_COOKIE, SESSION_COOKIE } from "../session/sessionMiddleware";
import { createSession } from "../session/sessionService";
import { AuthRepository } from "./auth.types";
import { authenticateWithCredentialVersion, InvalidCredentialsError } from "./authService";
import { parseLoginInput } from "./validation";

export const createLoginController =
  (repository: AuthRepository, sessionRepository: SessionRepository) =>
  async (req: Request, res: Response): Promise<void> => {
    try {
      const input = parseLoginInput(req.body);
      const { identity, passwordHash } = await authenticateWithCredentialVersion(repository, input);
      const session = await createSession(sessionRepository, identity, passwordHash);
      const csrfToken = crypto.randomBytes(32).toString("base64url");
      const secure = environment.NODE_ENV === "production" || req.secure;
      res.cookie(SESSION_COOKIE, session.token, {
        ...cookieOptions(secure),
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });
      res.cookie(CSRF_COOKIE, csrfToken, {
        httpOnly: false,
        secure,
        sameSite: "lax",
        maxAge: 7 * 24 * 60 * 60 * 1000,
        path: "/",
      });

      res.status(200).json({
        success: true,
        sessionEstablished: true,
        expiresAt: session.expiresAt.toISOString(),
        identity: {
          id: identity.id,
          name: identity.name,
          role: identity.role,
          clientId: identity.clientId,
          clientCode: identity.clientCode,
          resetPermission: identity.resetPermission,
        },
      });
    } catch (error) {
      if (error instanceof ZodError || error instanceof InvalidCredentialsError) {
        res.status(401).json(
          apiError({
            code: "INVALID_CREDENTIALS",
            message: "Invalid email, password, or client credentials.",
          }),
        );
        return;
      }

      logger.error({ event: "authentication_request_failed", err: error }, "Authentication request failed");
      res.status(500).json(
        apiError({
          code: "AUTHENTICATION_UNAVAILABLE",
          message: "Authentication is temporarily unavailable.",
          error,
        }),
      );
    }
  };
