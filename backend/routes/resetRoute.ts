import express from "express";
import { Pool, RowDataPacket } from "mysql2/promise";
import { TenantMonitoringEngine } from "../service/tenantMonitoringEngine";
import { MonitoringSelectionStore } from "../session/monitoringSelection";
import { requireCsrf, requireSession } from "../session/sessionMiddleware";
import { hashSessionToken } from "../session/sessionService";
import { SessionRepository } from "../session/session.types";
import { errorContext } from "../config/errorContext";
import { logger } from "../config/logger";
import { apiError } from "../middleware/apiError";

/**
 * Tenant-scoped reset. Client Users reset only their own client and only when
 * the stored permission allows it. A Super Admin may reset only a client that
 * the same authenticated session selected in Live Monitor, never an arbitrary
 * browser-supplied id.
 */
export function createResetRouter(
	sessions: SessionRepository,
	pool: Pool,
	engine: TenantMonitoringEngine,
	selections: MonitoringSelectionStore,
	notifyReset: (clientId: number) => void
) {
	const router = express.Router();

	router.post("/", requireSession(sessions), requireCsrf, async (req, res) => {
		const identity = req.authenticatedIdentity;
		if (!identity || !req.sessionToken) {
			res.status(401).json({ success: false, message: "Authentication required." });
			return;
		}

		let clientId: number | null = null;

		if (identity.role === "user") {
			if (identity.resetPermission !== "allowed" || !identity.clientId) {
				res.status(403).json({ success: false, message: "Reset permission is required." });
				return;
			}
			clientId = identity.clientId;
		} else {
			const requested = (req.body as { clientId?: unknown } | undefined)?.clientId;
			if (!Number.isSafeInteger(requested) || Number(requested) < 1) {
				res.status(400).json({ success: false, message: "Select an active client first." });
				return;
			}
			const selectedId = Number(requested);
			if (!selections.has(hashSessionToken(req.sessionToken), selectedId)) {
				res.status(403).json({ success: false, message: "Select this client in Live Monitor first." });
				return;
			}
			clientId = selectedId;
		}

		try {
			const [clients] = await pool.execute<RowDataPacket[]>(
				"SELECT id FROM clients WHERE id = ? AND status = 'active'", [clientId]
			);
			if (!clients.length) {
				res.status(403).json({ success: false, message: "The client is not active." });
				return;
			}

			const resetCount = await engine.resetClient(clientId);
			if (resetCount > 0) notifyReset(clientId);
			res.json({ success: true, resetCount, clientId });
		} catch (error) {
			logger.error({
				...errorContext(error),
				event: "reset_alerts_failed",
				operation: "reset_alerts",
				clientId,
			}, "Failed to reset alerts");
			res.status(500).json(apiError({
				code: "RESET_ALERTS_FAILED",
				message: "Failed to reset alerts.",
				error,
			}));
		}
	});

	return router;
}
