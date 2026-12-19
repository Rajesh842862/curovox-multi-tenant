import express from "express";
import { requireSession } from "../session/sessionMiddleware";
import { SessionRepository } from "../session/session.types";

/** Disable global report routes until their scoped replacements exist. */
export function installPhase08Guards(app: express.Express, sessions: SessionRepository): void {
	const unavailable: express.RequestHandler = (_req, res) => {
		res.status(503).json({ success: false, message: "Tenant-scoped access is not available yet." });
	};
	app.use("/api/report", requireSession(sessions), unavailable);
	app.use("/api/weekly/report", requireSession(sessions), unavailable);
}
