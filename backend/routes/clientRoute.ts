import express from "express";
import { ClientRepository } from "../clients/clientRepository";
import { clientStatusSchema, createClientSchema, editClientSchema } from "../clients/clientValidation";
import { errorContext } from "../config/errorContext";
import { logger as log } from "../config/logger";
import { apiError } from "../middleware/apiError";
import { SessionRepository } from "../session/session.types";
import { requireCsrf, requireSession } from "../session/sessionMiddleware";
import { sessionEvents } from "../session/sessionService";

export function createClientRouter(repository: ClientRepository, sessions: SessionRepository) {
  const router = express.Router();
  router.use(requireSession(sessions), (req, res, next) => {
    if (req.authenticatedIdentity?.role !== "super_admin") {
      res.status(403).json({ success: false, message: "Super Admin access required." });
      return;
    }
    next();
  });
  const validId = (value: string | string[]) => {
    if (typeof value !== "string") return null;
    const id = Number(value);
    return Number.isSafeInteger(id) && id > 0 ? id : null;
  };
  router.get("/", async (req, res) => {
    const search = typeof req.query.search === "string" ? req.query.search.trim().slice(0, 100) : "";
    const status = typeof req.query.status === "string" ? req.query.status : "";
    const page = Number(req.query.page ?? 1);
    const pageSize = Number(req.query.pageSize ?? 10);
    if (
      !["", "active", "inactive"].includes(status) ||
      !Number.isSafeInteger(page) ||
      page < 1 ||
      page > 1000000 ||
      !Number.isSafeInteger(pageSize) ||
      pageSize < 1 ||
      pageSize > 100
    ) {
      res.status(400).json({ success: false, message: "Invalid filter or pagination." });
      return;
    }
    res.json({ success: true, ...(await repository.list(search, status, page, pageSize)) });
  });
  router.get("/:id", async (req, res) => {
    const id = validId(req.params.id);
    if (!id) {
      res.status(400).json({ success: false, message: "Invalid client ID." });
      return;
    }
    const client = await repository.get(id);
    if (!client) {
      res.status(404).json({ success: false, message: "Client not found." });
      return;
    }
    res.json({ success: true, client });
  });
  router.post("/", requireCsrf, async (req, res) => {
    const parsed = createClientSchema.safeParse(req.body);
    if (!parsed.success) {
      res.status(400).json({ success: false, message: "Invalid client details.", issues: parsed.error.issues });
      return;
    }
    try {
      res.status(201).json({ success: true, client: await repository.create(parsed.data) });
    } catch (error) {
      if ((error as { code?: string }).code === "ER_DUP_ENTRY") {
        res.status(409).json({ success: false, message: "Client code already exists.", field: "clientCode" });
        return;
      }
      log.error(
        {
          ...errorContext(error),
          event: "client_create_failed",
          operation: "client_create",
        },
        "Client creation failed",
      );
      res.status(500).json(
        apiError({
          code: "CLIENT_CREATE_FAILED",
          message: "Unable to create client.",
          error,
        }),
      );
    }
  });
  router.put("/:id", requireCsrf, async (req, res) => {
    const id = validId(req.params.id);
    const parsed = editClientSchema.safeParse(req.body);
    if (!id || !parsed.success) {
      res.status(400).json({
        success: false,
        message: "Invalid client details.",
        issues: parsed.success ? [] : parsed.error.issues,
      });
      return;
    }
    const client = await repository.edit(id, parsed.data);
    if (!client) {
      res.status(404).json({ success: false, message: "Client not found." });
      return;
    }
    res.json({ success: true, client });
  });
  router.patch("/:id/status", requireCsrf, async (req, res) => {
    const id = validId(req.params.id);
    const parsed = clientStatusSchema.safeParse(req.body);
    if (!id || !parsed.success) {
      res.status(400).json({ success: false, message: "Invalid client status." });
      return;
    }
    if (!(await repository.setStatus(id, parsed.data.status))) {
      res.status(404).json({ success: false, message: "Client not found." });
      return;
    }
    if (parsed.data.status === "inactive") sessionEvents.emit("client-revoked", id);
    else sessionEvents.emit("client-activated", id);
    res.json({ success: true });
  });
  router.use((error: unknown, req: express.Request, res: express.Response, _next: express.NextFunction) => {
    log.error(
      {
        ...errorContext(error),
        event: "client_operation_failed",
        operation: `${req.method} ${req.path}`,
      },
      "Client operation failed",
    );
    res.status(500).json(
      apiError({
        code: "CLIENT_OPERATION_FAILED",
        message: "Unable to complete client request.",
        error,
      }),
    );
  });
  return router;
}
