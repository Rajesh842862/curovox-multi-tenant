import express from "express";
import { getAllReports } from "../controllers/reportController";
import { requireSession } from "../session/sessionMiddleware";
import { SessionRepository } from "../session/session.types";

export default function createReportRouter(sessions: SessionRepository): express.Router {
	const router = express.Router();
	router.use(requireSession(sessions));
	router.get("/", getAllReports);
	return router;
}
