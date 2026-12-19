import express from "express";
import rateLimit from "express-rate-limit";
import { AuthRepository } from "../auth/auth.types";
import { createLoginController } from "../auth/authController";
import { environment } from "../config/environment";
import { SessionRepository } from "../session/session.types";
import {
  CSRF_COOKIE,
  getSessionToken,
  requireCsrf,
  requireSession,
  SESSION_COOKIE,
} from "../session/sessionMiddleware";
import { revokeAllUserSessions, revokeSession } from "../session/sessionService";

const loginRateLimiter = rateLimit({
  windowMs: environment.LOGIN_RATE_LIMIT_WINDOW_MS,
  limit: environment.LOGIN_RATE_LIMIT_MAX,
  skipSuccessfulRequests: true,
  requestWasSuccessful: (_req, res) => {
    return res.statusCode !== 401;
  },
  standardHeaders: "draft-8",
  legacyHeaders: false,
  message: {
    success: false,
    message: "Too many login attempts. Please try again later.",
  },
});

export const createAuthRouter = (repository: AuthRepository, sessionRepository: SessionRepository): express.Router => {
  const router = express.Router();

  router.post("/login", loginRateLimiter, createLoginController(repository, sessionRepository));
  router.get("/me", requireSession(sessionRepository), (req, res) => {
    res.json({ success: true, identity: req.authenticatedIdentity });
  });
  router.get("/profile", requireSession(sessionRepository), async (req, res) => {
    const userId = req.authenticatedIdentity?.id;
    if (!userId || !repository.getAuthenticatedProfile) {
      res.status(404).json({ success: false, message: "Profile unavailable." });
      return;
    }

    const profile = await repository.getAuthenticatedProfile(userId);
    if (!profile) {
      res.status(404).json({ success: false, message: "Profile unavailable." });
      return;
    }

    res.json({ success: true, profile });
  });
  router.post("/logout", requireSession(sessionRepository), requireCsrf, async (req, res) => {
    await revokeSession(sessionRepository, getSessionToken(req), "manual_logout");
    res.clearCookie(SESSION_COOKIE, { path: "/" });
    res.clearCookie(CSRF_COOKIE, { path: "/" });
    res.json({ success: true });
  });
  router.post("/users/:userId/force-logout", requireSession(sessionRepository), requireCsrf, async (req, res) => {
    if (req.authenticatedIdentity?.role !== "super_admin") {
      res.status(403).json({ success: false, message: "Super Admin access required." });
      return;
    }
    const userId = Number(req.params.userId);
    if (!Number.isSafeInteger(userId) || userId <= 0) {
      res.status(400).json({ success: false, message: "Invalid user ID." });
      return;
    }
    const revokedCount = await revokeAllUserSessions(sessionRepository, userId);
    res.json({ success: true, revokedCount });
  });

  return router;
};
