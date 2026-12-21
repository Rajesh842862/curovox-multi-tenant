import path from "path";
import express from "express";
import { Pool, RowDataPacket } from "mysql2/promise";
import { MonitoringSelectionStore } from "../session/monitoringSelection";
import { requireSession } from "../session/sessionMiddleware";
import { hashSessionToken } from "../session/sessionService";
import { SessionRepository } from "../session/session.types";
import { errorContext } from "../config/errorContext";
import { logger } from "../config/logger";
import { apiError } from "../middleware/apiError";

const safeAudioFile = (value: string): boolean =>
	value === path.basename(value) && /^[A-Za-z0-9 _\-().]+\.mp3$/.test(value);

/**
 * Generated audio is shared content keyed by room/device/call, so the filename
 * alone cannot establish a tenant. Serve a file only when the authenticated
 * session's authorized client has a stored event that produces that filename.
 * This keeps the existing TTS files and pronunciation unchanged while blocking
 * cross-tenant audio access.
 */
export function createAudioRouter(
	sessions: SessionRepository,
	pool: Pool,
	selections: MonitoringSelectionStore,
	audioDir: string,
	isActiveAudioAuthorized: (clientId: number, file: string) => boolean
) {
	const router = express.Router();
	const root = path.resolve(audioDir);

	router.get("/:file", requireSession(sessions), async (req, res) => {
		const identity = req.authenticatedIdentity;
		const file = typeof req.params.file === "string" ? req.params.file : "";
		if (!identity || !req.sessionToken || !safeAudioFile(file)) {
			res.status(404).end();
			return;
		}

		const clientIds = identity.role === "user"
			? (identity.clientId ? [identity.clientId] : [])
			: selections.clientIds(hashSessionToken(req.sessionToken));
		if (clientIds.length === 0) {
			res.status(403).json({ success: false, message: "Select an active client first." });
			return;
		}

		try {
			for (const clientId of clientIds) {
				const [clients] = await pool.execute<RowDataPacket[]>(
					"SELECT client_code FROM clients WHERE id = ? AND status = 'active'", [clientId]
				);
				if (!clients.length || !isActiveAudioAuthorized(clientId, file)) continue;

				const target = path.resolve(root, file);
				if (!target.startsWith(`${root}${path.sep}`)) break;
				res.setHeader("Cache-Control", "private, no-store");
				res.sendFile(target, { headers: { "Content-Type": "audio/mpeg" } });
				return;
			}
			res.status(404).end();
		} catch (error) {
			logger.error({
				...errorContext(error),
				event: "audio_request_failed",
				operation: "load_authorized_audio",
				file,
			}, "Unable to load authorized audio");
			res.status(500).json(apiError({
				code: "AUDIO_LOAD_FAILED",
				message: "Unable to load audio.",
				error,
			}));
		}
	});

	return router;
}
