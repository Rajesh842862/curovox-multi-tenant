import express from "express";
import http from "http";
import { randomUUID } from "crypto";
import { Server } from "socket.io";
import cors from "cors";
import helmet from "helmet";
import pinoHttp from "pino-http";
import { pool, callbackPool, verifyDatabaseConnection } from "./config/db";
import createWeeklyReportRouter from "./routes/weeklyReportRoute";
import createReportRouter from "./routes/reportRoute";
import generate, {
	audioFileIsReady,
	generateAudioFilename,
	warmKokoro,
} from "./service/ttsService";
import { AudioTaskQueue } from "./service/audioQueue";
import {
	applyAlertEvent,
	isDuplicateActiveAlert,
	isEndCallType,
	sortActiveAlerts,
} from "./service/alertState";
import { ttsConfig } from "./config/ttsConfig";
import { publicDir } from "./config/paths";
import { createGracefulShutdown } from "./service/gracefulShutdown";
import { ActiveAlert, AlertData, NcbEspRow, ServerErrorPayload } from "./types";
import { createAuthRouter } from "./routes/authRoute";
import { MySqlAuthRepository } from "./auth/authRepository";
import { MySqlSessionRepository } from "./session/sessionRepository";
import { sessionEvents, authenticateSession } from "./session/sessionService";
import { createDashboardRouter } from "./routes/dashboardRoute";
import { MySqlDashboardRepository } from "./dashboard/dashboardRepository";
import { disconnectClientSockets } from "./session/clientSocketRevocation";
import { ClientRepository } from "./clients/clientRepository";
import { createClientRouter } from "./routes/clientRoute";
import { UserRepository } from "./users/userRepository";
import { createUserRouter } from "./routes/userRoute";
import { installPresenceNamespace } from "./session/presence";
import { TenantMonitoringEngine } from "./service/tenantMonitoringEngine";
import { installMonitoringNamespace } from "./session/monitoringNamespace";
import { MonitoringSelectionStore } from "./session/monitoringSelection";
import { createResetRouter } from "./routes/resetRoute";
import { createAudioRouter } from "./routes/audioRoute";
import { audioDir } from "./config/paths";
import { MySqlUnknownEventsRepository } from "./unknownEvents/unknownEventsRepository";
import { createUnknownEventsRouter } from "./routes/unknownEventsRoute";
import { environment } from "./config/environment";
import { logger } from "./config/logger";
import { httpErrorHandler } from "./middleware/httpErrorHandler";
import { DatabaseSchemaError, verifyDatabaseSchema } from "./config/db";
import { errorContext } from "./config/errorContext";

const app = express();
const authRepository = new MySqlAuthRepository(pool);
const sessionRepository = new MySqlSessionRepository(pool);
const dashboardRepository = new MySqlDashboardRepository(pool);
const monitoringSelections = new MonitoringSelectionStore();

void verifyDatabaseConnection()
	.then(() => logger.info({ event: "database_connected" }, "Database connection verified"))
	.then(async () => {
		await verifyDatabaseSchema();
		logger.info({
			event: "database_schema_verified",
			requiredTables: 4,
			missingTables: 0,
			missingColumns: 0,
		}, "Database schema verified");
	})
	.catch((error: unknown) => {
		const context = errorContext(error);
		if (error instanceof DatabaseSchemaError) {
			logger.error({
				...context,
				event: "database_schema_error",
				table: error.missingColumns[0]?.table ?? error.missingTables[0],
				column: error.missingColumns[0]?.column,
				missingTables: error.missingTables,
				missingColumns: error.missingColumns,
			}, "Database schema validation failed");
			return;
		}
		logger.error({
			...context,
			event: "database_connection_failed",
		}, "Database connection failed");
	});

app.use(
  cors({
    origin: environment.FRONTEND_URL,
    credentials: true,
    methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
  })
);

app.use(helmet({
	contentSecurityPolicy: {
		directives: {
			defaultSrc: ["'self'"],
			baseUri: ["'self'"],
			connectSrc: ["'self'", "ws:", "wss:"],
			fontSrc: ["'self'", "data:"],
			imgSrc: ["'self'", "data:", "blob:"],
			mediaSrc: ["'self'"],
			objectSrc: ["'none'"],
			scriptSrc: ["'self'"],
			styleSrc: ["'self'", "'unsafe-inline'"],
			frameAncestors: ["'self'"],
		},
	},
	crossOriginResourcePolicy: { policy: "cross-origin" },
	strictTransportSecurity: environment.NODE_ENV === "production"
		? { maxAge: 31536000, includeSubDomains: true }
		: false,
}));

app.use(pinoHttp({
	logger,
	genReqId: (req, res) => {
		const requestId = typeof req.headers["x-request-id"] === "string"
			? req.headers["x-request-id"].slice(0, 128)
			: randomUUID();
		res.setHeader("X-Request-Id", requestId);
		return requestId;
	},
	autoLogging: {
		ignore: (req) =>
			req.path.startsWith("/socket.io") ||
			req.path.startsWith("/audio/"),
	},
	customLogLevel: (_req, res, error) => {
		if (error || res.statusCode >= 500) return "error";
		if (res.statusCode >= 400) return "warn";
		return "info";
	},
	redact: [
		"req.headers.cookie",
		"req.headers.authorization",
		"req.headers['x-csrf-token']",
		"req.body",
		"req.query.password",
		"req.query.token",
		"req.query.session",
	],
	serializers: {
		req: (req) => ({
			method: req.method,
			url: typeof req.url === "string" ? req.url.split("?")[0] : "",
			id: req.id,
		}),
		res: (res) => ({ statusCode: res.statusCode }),
	},
}));

app.use(express.json({ limit: "100kb" }));
app.use("/audio", createAudioRouter(sessionRepository, pool, monitoringSelections, audioDir));
app.use(express.static(publicDir));

app.get("/", (_req, res) => {
	res.status(200).json({
		success: true,
	});
});

app.use("/api/report", createReportRouter(sessionRepository));
app.use("/api/auth", createAuthRouter(authRepository, sessionRepository));
app.use("/api", createWeeklyReportRouter(sessionRepository));
app.use("/api/admin/dashboard", createDashboardRouter(dashboardRepository, sessionRepository));
app.use("/api/admin/clients", createClientRouter(new ClientRepository(pool), sessionRepository));

const server = http.createServer(app);

const io = new Server(server, {
	cors: {
      origin: environment.FRONTEND_URL,
		credentials: true,
		methods: ["GET", "POST"],
	},
});
const presence = installPresenceNamespace(io, sessionRepository, pool);
app.use("/api/admin/users", createUserRouter(new UserRepository(pool, presence.onlineUserIds), sessionRepository));
app.use("/api/admin/unknown-events", createUnknownEventsRouter(
	new MySqlUnknownEventsRepository(pool),
	sessionRepository
));

io.use(async (socket, next) => {
	try {
		const cookieHeader = socket.handshake.headers.cookie ?? "";
		const sessionCookie = cookieHeader
			.split(";")
			.map((part) => part.trim())
			.find((part) => part.startsWith("curovox_session="))
			?.split("=")
			.slice(1)
			.join("=");
		const identity = await authenticateSession(
			sessionRepository,
			sessionCookie
		);
		if (!identity) {
			next(new Error("Unauthorized"));
			return;
		}
		// The previous namespace broadcasts global alert state. Do not allow
		// either role to join it until tenant-scoped monitoring replaces it.
		next(new Error("Tenant monitoring is unavailable until isolation is enabled."));
	} catch {
		next(new Error("Unauthorized"));
	}
});

const POLL_INTERVAL_MS = environment.ALERT_POLL_INTERVAL_MS;
const POLL_BATCH_SIZE = environment.ALERT_POLL_BATCH_SIZE;

let activeAlerts: ActiveAlert[] = [];
// Last event that was fully applied to activeAlerts. It is never moved to the
// table's maximum sno without processing every event up to that point.
let lastProcessedSno = 0;
let isChecking = false;
let stateReady = false;
let pollerStarted = false;
let shuttingDown = false;
let pollerTimer: NodeJS.Timeout | undefined;

// Serializes polling and reset operations so they cannot mutate activeAlerts
// or the cursor concurrently.
let operationQueue: Promise<void> = Promise.resolve();

const runExclusive = <T>(task: () => Promise<T>): Promise<T> => {
	const result = operationQueue.then(task, task);

	operationQueue = result.then(
		() => undefined,
		() => undefined
	);

	return result;
};

const sendErrorToFrontend = (message: ServerErrorPayload): void => {
	io.emit("server-error", {
		success: false,
		message,
		time: new Date(),
	});
};

const getSortedActiveAlerts = (): ActiveAlert[] => sortActiveAlerts(activeAlerts);

// New calls replace any existing alert for the same room/device. Cancel,
// acknowledged and reset events remove it. This is deliberately idempotent so
// a retried or duplicated event converges to the same state.
const applyEventToState = (row: NcbEspRow): AlertData => {
	const result = applyAlertEvent(activeAlerts, row);

	activeAlerts = result.alerts;

	return result.alertData;
};

type AudioContext = Pick<AlertData, "room" | "callType" | "device_type" | "placeType">;

const reportAudioFailure = (error: Error, alert?: AudioContext): void => {
	const context = alert ? `room=${alert.room} callType=${alert.callType} device=${alert.device_type}: ` : "";

	logger.error({ event: "audio_generation_failed", context, err: error }, "Audio generation failed");

	if (error.message === "getaddrinfo ENOTFOUND speech.platform.bing.com") {
		sendErrorToFrontend({
			type: "AUDIO_GENERATION_FAILED",
			message: "Kindly check your internet , audio generate failed!",
			code: "AUDIO_GENERATION_FAILED",
		});
	} else {
		sendErrorToFrontend({
			type: "AUDIO_GENERATION_FAILED",
			message: "Audio generation failed. Please try again.",
			code: "AUDIO_GENERATION_FAILED",
		});
	}
};

// Audio is best-effort and must never delay alert delivery. Both live events and
// restart recovery feed this queue; duplicate keys are coalesced and concurrency
// is bounded so a slow TTS provider cannot grow work without limit.
const audioQueue = new AudioTaskQueue({
	concurrency: ttsConfig.audio.queueConcurrency,
	maxQueueSize: ttsConfig.audio.queueMaxSize,
	onError: (error) => reportAudioFailure(error),
});

const reportAudioDrop = (key: string, alert?: AudioContext): void => {
	const context = alert ? `room=${alert.room} callType=${alert.callType} device=${alert.device_type}: ` : "";

	logger.warn({ event: "audio_queue_full", context, key }, "Audio queue full; alert remains active");

	sendErrorToFrontend({
		type: "AUDIO_QUEUE_FULL",
		message: "Audio queue is full; audio generation was skipped. The alert is still active.",
		error: key,
	});
};

const audioKeyForAlert = (
	alert: Pick<AlertData, "room" | "device_type" | "callType" | "placeType">
): string =>
	generateAudioFilename(alert.room, alert.device_type, alert.callType, alert.placeType);

const findActiveAlertByAudioKey = (key: string): ActiveAlert | undefined =>
	activeAlerts.find((alert) => audioKeyForAlert(alert) === key);

const enqueueAudioForAlert = (alert: AudioContext): void => {
	if (isEndCallType(alert.callType)) return;

	const key = audioKeyForAlert(alert);

	if (audioQueue.has(key)) return;

	const result = audioQueue.enqueue(key, async () => {
		// The alert may have been cancelled/reset while waiting in the queue.
		// Generate only while an alert with this audio key is still active.
		const activeAlert = findActiveAlertByAudioKey(key);

		if (!activeAlert) {
			logger.debug({ event: "tts_skipped_inactive_alert", key }, "Skipping TTS for inactive alert");
			return;
		}

		// Check the file inside the bounded queue too, rather than starting an
		// unbounded number of filesystem probes when many events arrive at once.
		const ready = await audioFileIsReady(
			activeAlert.room,
			activeAlert.device_type,
			activeAlert.callType,
			activeAlert.placeType
		);

		if (ready) return;

		try {
			await generate(
				activeAlert.room,
				activeAlert.callType,
				activeAlert.device_type,
				activeAlert.placeType
			);

			// Do not announce audio for an alert that was cleared while TTS ran.
			const stillActive = findActiveAlertByAudioKey(key);

			if (stillActive) {
				io.emit("alert-audio-ready", stillActive);
			}
		} catch (error) {
			reportAudioFailure(error as Error, activeAlert);
		}
	});

	if (result === "full") {
		reportAudioDrop(key, alert);
	}
};

// Called once after history replay. Only the final active set is considered, so
// cancelled/acknowledged/reset calls from history never trigger TTS.
const recoverAudioForActiveAlerts = (): void => {
	const alerts = [...activeAlerts];

	for (const alert of alerts) {
		enqueueAudioForAlert(alert);
	}

	if (alerts.length > 0) {
		logger.info({ event: "audio_recovery_scheduled", count: alerts.length }, "Audio recovery scheduled");
	}
};

const processEvent = async (row: NcbEspRow): Promise<void> => {
	// Device retries can insert the same active call more than once with a
	// different sno. Ignore those exact duplicates so they cannot replay the
	// announcement. A repeated call with a new event time still gets through.
	if (!isEndCallType(row.callType) && isDuplicateActiveAlert(activeAlerts, row)) {
		logger.debug({
			event: "duplicate_active_alert_ignored",
			room: row.room,
			device: row.device_type,
			callType: row.callType,
			sno: row.sno,
		}, "Duplicate active alert ignored");
		// Do not re-announce, but still give a retry a chance to repair a
		// missing/invalid MP3. The queue coalesces this with any in-flight job,
		// and the task returns immediately when a valid file already exists.
		enqueueAudioForAlert(row);
		return;
	}

	// Critical path: apply the state transition and emit the alert before any
	// audio work. A cancel/acknowledged/reset is therefore never blocked behind
	// TTS, and the poller can continue reading the next event immediately.
	const alertData = applyEventToState(row);

	io.emit("new-alert", alertData);

	if (!isEndCallType(row.callType)) {
		enqueueAudioForAlert(alertData);
	}
};

// Rebuilds the in-memory alert list from the events already stored in MySQL.
// Historical events are applied only to state; they are not re-announced as
// new alerts. MAX(sno) and every replay batch run in one transaction so they
// share a consistent InnoDB snapshot (the production table is InnoDB with
// REPEATABLE-READ). If the engine were non-transactional, the cursor rule below
// still prevents a permanent skip.
const restoreStateFromHistory = async (): Promise<void> => {
	activeAlerts = [];

	const connection = await pool.getConnection();

	let highWaterMark = 0;
	let cursor = 0;

	try {
		await connection.beginTransaction();

		const [maxRows] = await connection.query("SELECT MAX(sno) AS maxSno FROM ncb_esp");
		const typedMaxRows = maxRows as { maxSno: number | null }[];

		highWaterMark = Number(typedMaxRows[0]?.maxSno ?? 0);

		while (cursor < highWaterMark) {
			const [rows] = await connection.query(
				"SELECT * FROM ncb_esp WHERE sno > ? AND sno <= ? ORDER BY sno ASC LIMIT ?",
				[cursor, highWaterMark, POLL_BATCH_SIZE]
			);

			const typedRows = rows as NcbEspRow[];

			if (typedRows.length === 0) break;

			for (const row of typedRows) {
				applyEventToState(row);
				cursor = row.sno;
			}

			if (typedRows.length < POLL_BATCH_SIZE) break;
		}

		// Under the InnoDB snapshot this should always be equal. If it is not, do
		// not mark state ready or advance the cursor; retry the whole replay from
		// a fresh snapshot instead of silently leaving a hole.
		if (cursor < highWaterMark) {
			throw new Error(
				`History replay stopped at sno ${cursor} before high-water mark ${highWaterMark}`
			);
		}

		await connection.commit();
	} catch (error) {
		await connection.rollback().catch(() => undefined);
		throw error;
	} finally {
		connection.release();
	}

	// Only the last row actually applied becomes the cursor. This is equal to the
	// high-water mark after a complete replay, but assigning the cursor keeps the
	// invariant explicit: the cursor never moves without a processed row.
	lastProcessedSno = cursor;

	logger.info({
		event: "alert_history_restored",
		activeAlertCount: activeAlerts.length,
		lastProcessedSno,
		highWaterMark,
	}, "Alert history restored");
};

// Reads pending events in ascending sno order. The cursor is advanced one row
// at a time, only after that row has been applied and emitted successfully.
// If the database fails mid-batch, the next cycle retries from the last fully
// processed event instead of jumping to the latest id.
const processPendingEvents = async (): Promise<void> => {
	while (true) {
		const [rows] = await pool.query(
			"SELECT * FROM ncb_esp WHERE sno > ? ORDER BY sno ASC LIMIT ?",
			[lastProcessedSno, POLL_BATCH_SIZE]
		);

		const typedRows = rows as NcbEspRow[];

		if (typedRows.length === 0) return;

		for (const row of typedRows) {
			await processEvent(row);
			lastProcessedSno = row.sno;
		}

		if (typedRows.length < POLL_BATCH_SIZE) return;

		// Let HTTP/socket work run between large batches.
		await new Promise<void>((resolve) => setImmediate(resolve));
	}
};

const checkNewEntry = (): void => {
	if (isChecking || !stateReady) return;

	isChecking = true;

	void runExclusive(processPendingEvents)
		.catch((error) => {
			const err = error as Error;

			logger.error({ event: "alert_poll_failed", err }, "Alert poll failed");

			sendErrorToFrontend({
				type: "SERVER_ERROR",
				message: "Database connection  or Audio failed !",
				error: err.message,
			});
		})
		.finally(() => {
			isChecking = false;
		});
};

// Waits for the database, restores the active state, then starts exactly one
// polling interval. There is no "reset cursor to MAX" recovery path: while the
// database is unavailable the existing cursor stays where it was, and every
// event that arrived during the outage is processed in order afterwards.
const startPoller = async (): Promise<void> => {
	if (pollerStarted) return;

	pollerStarted = true;

	while (!stateReady) {
		if (shuttingDown) return;

		try {
			await restoreStateFromHistory();
			stateReady = true;
		} catch (error) {
			const err = error as Error;

			logger.error({ event: "alert_initialization_failed", err }, "Alert initialization failed");

			sendErrorToFrontend({
				type: "DB_CONNECTION_ERROR",
				message: "Database initialization failed. Retrying...",
				error: err.message,
			});

			await new Promise<void>((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
		}
	}

	if (shuttingDown) return;

	// Clients that connected before the replay finished receive the restored
	// state now. New clients get it directly from the connection handler.
	io.emit("existing-alerts", getSortedActiveAlerts());

	// Missing audio for the restored active set is generated in the background.
	// This is intentionally after the snapshot: a slow TTS provider must not
	// delay state delivery or poller startup.
	recoverAudioForActiveAlerts();

	pollerTimer = setInterval(checkNewEntry, POLL_INTERVAL_MS);

	// Drain anything inserted after the restore snapshot immediately.
	checkNewEntry();

	if (ttsConfig.kokoro.enabled && ttsConfig.kokoro.prewarm) {
		void warmKokoro().catch((error) => {
			logger.warn({ event: "kokoro_prewarm_failed", err: error }, "Kokoro prewarm failed");
		});
	}

	logger.info({ event: "alert_polling_started", intervalMs: POLL_INTERVAL_MS }, "Alert polling started");
};

// The legacy global namespace remains blocked; monitoring and audio are
// delivered only through the authenticated tenant boundaries.
const tenantEngine = new TenantMonitoringEngine(pool, POLL_BATCH_SIZE);
const monitoring = installMonitoringNamespace(io, sessionRepository, pool, tenantEngine, monitoringSelections);

// Audio work is keyed per client so two tenants that share a room/device label
// cannot consume each other's audio-ready notification.
const findTenantActiveAlertByAudioKey = (clientId: number, key: string) =>
	tenantEngine.snapshot(clientId).find((alert) => audioKeyForAlert(alert) === key);

const enqueueTenantAudio = (clientId: number, alert: AudioContext): void => {
	if (isEndCallType(alert.callType)) return;
	const key = audioKeyForAlert(alert);
	const queueKey = `${clientId}:${key}`;
	if (audioQueue.has(queueKey)) return;

	const result = audioQueue.enqueue(queueKey, async () => {
		const activeAlert = findTenantActiveAlertByAudioKey(clientId, key);
		if (!activeAlert) return;
		const ready = await audioFileIsReady(
			activeAlert.room, activeAlert.device_type, activeAlert.callType, activeAlert.placeType
		);
		if (ready) return;
		try {
			await generate(activeAlert.room, activeAlert.callType, activeAlert.device_type, activeAlert.placeType);
			const stillActive = findTenantActiveAlertByAudioKey(clientId, key);
			if (stillActive) monitoring.notifyAudioReady(clientId, stillActive);
		} catch (error) {
			reportAudioFailure(error as Error, activeAlert);
		}
	});

	if (result === "full") reportAudioDrop(queueKey, alert);
};

const recoverTenantAudio = (clientId?: number): void => {
	const clientIds = clientId === undefined ? tenantEngine.activeClientIds() : [clientId];
	for (const id of clientIds) {
		for (const alert of tenantEngine.snapshot(id)) enqueueTenantAudio(id, alert);
	}
};

tenantEngine.subscribe((clientId, event) => {
	enqueueTenantAudio(clientId, event);
});

const startTenantPolling = async (): Promise<void> => {
	while (!shuttingDown) {
		try {
			await tenantEngine.initialize();
			break;
		} catch (error) {
			logger.error({
				...errorContext(error),
				event: "tenant_monitoring_initialization_failed",
				operation: "tenant_monitoring_initialize",
			}, "Tenant monitoring initialization failed; retrying");
			await new Promise<void>((resolve) => setTimeout(resolve, POLL_INTERVAL_MS));
		}
	}
	if (shuttingDown) return;
	recoverTenantAudio();
	const poll = () => {
		if (isChecking || shuttingDown) return;
		isChecking = true;
		void tenantEngine.poll().catch((error) => {
			logger.error({
				...errorContext(error),
				event: "tenant_monitoring_poll_failed",
				operation: "tenant_monitoring_poll",
			}, "Tenant monitoring poll failed; cursor will be retried");
		}).finally(() => { isChecking = false; });
	};
	pollerTimer = setInterval(poll, POLL_INTERVAL_MS);
	poll();
};
void startTenantPolling();

app.use("/api/reset-alerts", createResetRouter(
	sessionRepository, pool, tenantEngine, monitoringSelections, monitoring.notifyReset
));
app.use(httpErrorHandler);

io.on("connection", (socket) => {
	logger.info({ event: "socket_connected", socketId: socket.id }, "Socket connected");

	// Recheck after registration so deactivation during the handshake cannot
	// create a socket that missed the revocation notification.
	const cookie = socket.handshake.headers.cookie?.split(";")
		.map((part) => part.trim()).find((part) => part.startsWith("curovox_session="))
		?.slice("curovox_session=".length);
	void authenticateSession(sessionRepository, cookie).then((identity) => {
		if (!identity) {
			socket.emit("session-ended", { reason: "client_inactive" });
			socket.disconnect(true);
			return;
		}
		if (socket.connected) socket.emit("existing-alerts", getSortedActiveAlerts());
	}).catch((error) => {
		logger.error({
			...errorContext(error),
			event: "socket_session_validation_failed",
			operation: "socket_connection_validation",
			socketId: socket.id,
		}, "Socket session validation failed; disconnecting socket");
		socket.disconnect(true);
	});

	socket.on("disconnect", () => {
		logger.info({ event: "socket_disconnected", socketId: socket.id }, "Socket disconnected");
	});
});

sessionEvents.on("client-revoked", (clientId: number) => {
	disconnectClientSockets(io, clientId);
	void tenantEngine.deactivate(clientId).catch((error) =>
		logger.error({ event: "tenant_state_invalidation_failed", clientId, err: error }, "Tenant state invalidation failed")
	);
});
sessionEvents.on("client-activated", (clientId: number) => {
	void tenantEngine.reactivate(clientId)
		.then((restored) => { if (restored) recoverTenantAudio(clientId); })
		.catch((error) =>
			logger.error({ event: "tenant_state_recovery_failed", clientId, err: error }, "Tenant state recovery failed")
		);
});

sessionEvents.on("user-revoked", (userId: number, reason = "force_logout") => {
	for (const socket of io.sockets.sockets.values()) {
		if (socket.data.identity?.id === userId) {
			socket.emit("session-ended", { reason });
			socket.disconnect(true);
		}
	}
});

sessionEvents.on("session-revoked", (sessionId: string) => {
	for (const socket of io.sockets.sockets.values()) {
		if (socket.data.sessionId === sessionId) {
			socket.emit("session-ended", { reason: "manual_logout" });
			socket.disconnect(true);
		}
	}
});

const sessionValidationTimer = setInterval(() => {
	for (const socket of io.sockets.sockets.values()) {
		const sessionCookie = socket.handshake.headers.cookie
			?.split(";")
			.map((part) => part.trim())
			.find((part) => part.startsWith("curovox_session="))
			?.split("=")
			.slice(1)
			.join("=");
		void authenticateSession(sessionRepository, sessionCookie).then((identity) => {
			if (!identity) {
				socket.emit("session-ended", { reason: "session_expired" });
				socket.disconnect(true);
			}
		}).catch((error) => {
			logger.error({
				...errorContext(error),
				event: "socket_session_revalidation_failed",
				operation: "socket_session_revalidation",
				socketId: socket.id,
			}, "Socket session revalidation failed; disconnecting socket");
			socket.disconnect(true);
		});
	}
}, environment.SESSION_VALIDATION_INTERVAL_MS);

process.on("unhandledRejection", (err) => {
	logger.error({ event: "unhandled_rejection", err }, "Unhandled promise rejection");
});

const SHUTDOWN_TIMEOUT_MS = environment.SHUTDOWN_TIMEOUT_MS;

const closeCallbackPool = (): Promise<void> =>
	new Promise((resolve) => {
		try {
			callbackPool.end(() => resolve());
		} catch {
			resolve();
		}
	});

const closeHttpServer = (): Promise<void> =>
	new Promise((resolve) => {
		io.close(() => resolve());
	});

const shutdown = createGracefulShutdown({
	timeoutMs: SHUTDOWN_TIMEOUT_MS,
	steps: [
		{
			name: "alert poller",
			run: () => {
				shuttingDown = true;

				if (pollerTimer) clearInterval(pollerTimer);
				clearInterval(sessionValidationTimer);

				pollerTimer = undefined;
			},
		},
		{
			name: "in-flight alert operation",
			run: async () => {
				await operationQueue;
				await tenantEngine.waitForIdle();
			},
		},
		{
			name: "audio queue",
			run: async () => {
				await audioQueue.waitForIdle();
			},
		},
		{ name: "monitoring and presence listeners", run: () => { monitoring.dispose(); presence.dispose(); } },
		{ name: "HTTP and Socket.IO", run: closeHttpServer },
		{
			name: "database pools",
			run: async () => {
				await Promise.allSettled([pool.end(), closeCallbackPool()]);
			},
		},
	],
	onComplete: (exitCode) => {
		logger.info({ event: "shutdown_complete", exitCode }, "Shutdown complete");
		process.exit(exitCode);
	},
});

process.once("SIGINT", () => {
	void shutdown("SIGINT");
});

process.once("SIGTERM", () => {
	void shutdown("SIGTERM");
});

process.once("uncaughtException", (err) => {
	logger.fatal({ event: "uncaught_exception", err }, "Uncaught exception");
	void shutdown("uncaughtException", 1);
});

const PORT = environment.PORT;

server.listen(PORT, () => {
	logger.info({ event: "server_started", port: PORT }, "Server started");
});
