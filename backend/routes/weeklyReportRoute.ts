import express from "express";
import { getWeeklyReports } from "../controllers/weeklyReportController";
import { requireSession } from "../session/sessionMiddleware";
import { SessionRepository } from "../session/session.types";

export default function createWeeklyReportRouter(sessions: SessionRepository): express.Router {
	const router = express.Router();
	router.use(requireSession(sessions));
	router.get("/weekly/report", getWeeklyReports);
	return router;
}
