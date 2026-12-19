import express from "express";
import { z } from "zod";
import { requireSession } from "../session/sessionMiddleware";
import { SessionRepository } from "../session/session.types";
import { MySqlUnknownEventsRepository } from "../unknownEvents/unknownEventsRepository";

const classificationSchema = z.enum(["", "missing", "invalid", "inactive"]).default("");
const dateSchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).or(z.literal(""));

const listQuerySchema = z.object({
	search: z.string().trim().max(100).default(""),
	classification: classificationSchema,
	eventType: z.string().trim().max(30).default(""),
	fromDate: dateSchema.default(""),
	toDate: dateSchema.default(""),
	page: z.coerce.number().int().min(1).max(1_000_000).default(1),
	pageSize: z.coerce.number().int().min(1).max(100).default(10),
});

const idSchema = z.coerce.number().int().positive().safe();

export function createUnknownEventsRouter(
	repository: MySqlUnknownEventsRepository,
	sessions: SessionRepository
) {
	const router = express.Router();
	router.use(requireSession(sessions), (req, res, next) => {
		if (req.authenticatedIdentity?.role !== "super_admin") {
			res.status(403).json({ success: false, message: "Super Admin access required." });
			return;
		}
		next();
	});

	router.get("/", async (req, res) => {
		const parsed = listQuerySchema.safeParse(req.query);
		if (!parsed.success || (parsed.data.fromDate && parsed.data.toDate && parsed.data.fromDate > parsed.data.toDate)) {
			res.status(400).json({ success: false, message: "Invalid unknown-event filters." });
			return;
		}
		res.json({ success: true, ...await repository.list(parsed.data) });
	});

	router.get("/:sno", async (req, res) => {
		const parsed = idSchema.safeParse(req.params.sno);
		if (!parsed.success) {
			res.status(400).json({ success: false, message: "Invalid event identifier." });
			return;
		}
		const event = await repository.get(parsed.data);
		if (!event) {
			res.status(404).json({ success: false, message: "Unknown event not found." });
			return;
		}
		res.json({ success: true, event });
	});
	return router;
}
