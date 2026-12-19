import express from "express";
import { logger as log } from "../config/logger";
import { UserRepository } from "../users/userRepository";
import { createUserSchema, editUserSchema, resetUserPasswordSchema, userStatusSchema } from "../users/userValidation";
import { requireCsrf, requireSession } from "../session/sessionMiddleware";
import { SessionRepository } from "../session/session.types";
import { errorContext } from "../config/errorContext";
import { apiError } from "../middleware/apiError";

export function createUserRouter(repository: UserRepository, sessions: SessionRepository) {
	const router = express.Router();
	router.use(requireSession(sessions), (req, res, next) => {
		if (req.authenticatedIdentity?.role !== "super_admin") {
			res.status(403).json({ success: false, message: "Super Admin access required." }); return;
		}
		next();
	});
	const idOf = (value: unknown): number | null => {
		if (typeof value !== "string" || !/^[1-9]\d*$/.test(value)) return null;
		const id = Number(value);
		return Number.isSafeInteger(id) ? id : null;
	};
	router.get("/clients", async (req, res) => {
		const all = req.query.all;
		if (all !== undefined && all !== "true") { res.status(400).json({ success: false, message: "Invalid client filter." }); return; }
		res.json({ success: true, clients: await repository.clientOptions(all === "true") });
	});
	router.get("/", async (req, res) => {
		const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 100) : "";
		const status = typeof req.query.status === "string" ? req.query.status : "";
		const permission = typeof req.query.permission === "string" ? req.query.permission : "";
		const presence = typeof req.query.presence === "string" ? req.query.presence : "";
		const clientId = req.query.clientId === undefined || req.query.clientId === "" ? null : idOf(req.query.clientId);
		const page = Number(req.query.page ?? 1), pageSize = Number(req.query.pageSize ?? 10);
		if (!["", "active", "inactive"].includes(status) || !["", "allowed", "blocked"].includes(permission) ||
			!["", "online", "offline"].includes(presence) || (req.query.clientId && !clientId) ||
			!Number.isSafeInteger(page) || page < 1 || page > 1000000 ||
			!Number.isSafeInteger(pageSize) || pageSize < 1 || pageSize > 100) {
			res.status(400).json({ success: false, message: "Invalid filter or pagination." }); return;
		}
		res.json({ success: true, ...await repository.list({ search, clientId, status, permission, presence, page, pageSize }) });
	});
	router.get("/:id", async (req, res) => {
		const id = idOf(req.params.id);
		if (!id) { res.status(400).json({ success: false, message: "Invalid user ID." }); return; }
		const user = await repository.get(id);
		if (!user) { res.status(404).json({ success: false, message: "User not found." }); return; }
		res.json({ success: true, user });
	});
	router.post("/", requireCsrf, async (req, res) => {
		const parsed = createUserSchema.safeParse(req.body);
		if (!parsed.success) {
			res.status(400).json({ success: false, message: "Invalid user details.", issues: parsed.error.issues }); return;
		}
		try {
			const user = await repository.create(parsed.data);
			if (!user) { res.status(409).json({ success: false, message: "Select an active client.", field: "clientId" }); return; }
			res.status(201).json({ success: true, user });
		} catch (error) {
			if ((error as { code?: string }).code === "ER_DUP_ENTRY") {
				res.status(409).json({ success: false, message: "Email already exists for this client.", field: "email" }); return;
			}
			throw error;
		}
	});
	router.put("/:id", requireCsrf, async (req, res) => {
		const id = idOf(req.params.id), parsed = editUserSchema.safeParse(req.body);
		if (!id || !parsed.success) {
			res.status(400).json({ success: false, message: "Invalid user details.", issues: parsed.success ? [] : parsed.error.issues }); return;
		}
		try {
			const user = await repository.edit(id, parsed.data);
			if (!user) { res.status(404).json({ success: false, message: "User not found." }); return; }
			res.json({ success: true, user });
		} catch (error) {
			if ((error as { code?: string }).code === "ER_DUP_ENTRY") {
				res.status(409).json({ success: false, message: "Email already exists for this client.", field: "email" }); return;
			}
			throw error;
		}
	});
	router.patch("/:id/status", requireCsrf, async (req, res) => {
		const id = idOf(req.params.id), parsed = userStatusSchema.safeParse(req.body);
		if (!id || !parsed.success) { res.status(400).json({ success: false, message: "Invalid user status." }); return; }
		if (!await repository.setStatus(id, parsed.data.status)) { res.status(404).json({ success: false, message: "User not found." }); return; }
		res.json({ success: true });
	});
	router.post("/:id/password", requireCsrf, async (req, res) => {
		const id = idOf(req.params.id), parsed = resetUserPasswordSchema.safeParse(req.body);
		if (!id || !parsed.success) {
			res.status(400).json({ success: false, message: "Invalid password.", issues: parsed.success ? [] : parsed.error.issues }); return;
		}
		if (!await repository.resetPassword(id, parsed.data.password)) { res.status(404).json({ success: false, message: "User not found." }); return; }
		res.json({ success: true });
	});
	router.post("/:id/force-logout", requireCsrf, async (req, res) => {
		const id = idOf(req.params.id);
		if (!id) { res.status(400).json({ success: false, message: "Invalid user ID." }); return; }
		if (!await repository.forceLogout(id)) { res.status(404).json({ success: false, message: "User not found." }); return; }
		res.json({ success: true });
	});
	router.use((error: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
		log.error({
			...errorContext(error),
			event: "user_operation_failed",
			operation: `${req.method} ${req.path}`,
		}, "User management request failed");
		res.status(500).json(apiError({
			code: "USER_OPERATION_FAILED",
			message: "Unable to complete user request.",
			error,
		}));
	});
	return router;
}
