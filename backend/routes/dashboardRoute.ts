import express from "express";
import { requireSession } from "../session/sessionMiddleware";
import { SessionRepository } from "../session/session.types";
import { DashboardRepository } from "../dashboard/dashboardRepository";

export const createDashboardRouter = (
	repository: DashboardRepository,
	sessionRepository: SessionRepository
): express.Router => {
	const router = express.Router();
	const requireSuperAdmin: express.RequestHandler = (req, res, next) => {
		if (req.authenticatedIdentity?.role !== "super_admin") {
			res.status(403).json({ success: false, message: "Super Admin access required." });
			return;
		}
		next();
	};

	router.use(requireSession(sessionRepository), requireSuperAdmin);
	router.get("/", async (_req, res) => {
		const [summary, clients] = await Promise.all([
			repository.getSummary(),
			repository.listClients(),
		]);
		res.json({ success: true, summary, clients });
	});

	router.get("/clients", async (req, res) => {
		const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 100) : "";
		res.json({ success: true, clients: await repository.listClients(search) });
	});

	return router;
};
