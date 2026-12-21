import express from "express";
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
		let selectionTabId: string | null = null;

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
			const tabId = req.header("x-monitor-tab-id");
			if (!tabId || tabId.length > 128 ||
				!selections.has(hashSessionToken(req.sessionToken), tabId, selectedId)) {
				res.status(403).json({ success: false, message: "Select this client in Live Monitor first." });
				return;
			}
			clientId = selectedId;
			selectionTabId = tabId;
		}

		try {
			const resetCount = await engine.resetClient(clientId, identity.role === "super_admin"
				? () => Boolean(selectionTabId && selections.has(hashSessionToken(req.sessionToken as string), selectionTabId, clientId as number))
				: undefined);
			if (resetCount < 0) {
				res.status(403).json({ success: false, message: "The monitoring selection changed. Select the client again." });
				return;
			}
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
