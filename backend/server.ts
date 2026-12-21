import http from "http";
import { pool, callbackPool, verifyDatabaseConnection } from "./config/db";
import generate, {
	audioFileIsReady,
	generateAudioFilename,
	warmKokoro,
} from "./service/ttsService";
import { AudioRepairScheduler, AudioTaskQueue } from "./service/audioQueue";
import {
	applyAlertEvent,
	isDuplicateActiveAlert,
	isEndCallType,
	sortActiveAlerts,
} from "./service/alertState";
import { ttsConfig } from "./config/ttsConfig";
import { createGracefulShutdown } from "./service/gracefulShutdown";
import { ActiveAlert, AlertData, NcbEspRow, ServerErrorPayload } from "./types";
import { MySqlAuthRepository } from "./auth/authRepository";
import { MySqlSessionRepository } from "./session/sessionRepository";
import { authenticateSession } from "./session/sessionService";
import { MySqlDashboardRepository } from "./dashboard/dashboardRepository";
import { TenantMonitoringEngine } from "./service/tenantMonitoringEngine";
import { MonitoringSelectionStore } from "./session/monitoringSelection";
import { environment } from "./config/environment";
import { logger } from "./config/logger";
import { DatabaseSchemaError, verifyDatabaseSchema } from "./config/db";
import { errorContext } from "./config/errorContext";
import { isRuntimeReady } from "./runtime/readiness";
import { isActiveAudioAuthorized as isAuthorizedActiveAudio } from "./service/audioAuthorization";
import { createApp } from "./app/createApp";
import { createSocketServer } from "./realtime/createSocketServer";
import { createTenantAudioCoordinator } from "./service/tenantAudioCoordinator";
import { createRuntime } from "./runtime/createRuntime";

const authRepository = new MySqlAuthRepository(pool);
const sessionRepository = new MySqlSessionRepository(pool);
const dashboardRepository = new MySqlDashboardRepository(pool);
const monitoringSelections = new MonitoringSelectionStore();
const POLL_INTERVAL_MS = environment.ALERT_POLL_INTERVAL_MS;
const POLL_BATCH_SIZE = environment.ALERT_POLL_BATCH_SIZE;
const tenantEngine = new TenantMonitoringEngine(pool, POLL_BATCH_SIZE);
let isActiveAudioAuthorized = (_clientId: number, _file: string): boolean => false;
let databaseConnectionReady = false;
let databaseSchemaReady = false;
let tenantPollingReady = false;
let shuttingDown = false;

const monitoringRef = {
	notifyReset: (_clientId: number): void => undefined,
	notifyAudioError: (_clientId: number, _message: ServerErrorPayload): void => undefined,
};
const presenceRef = { onlineUserIds: (): number[] => [] };

void verifyDatabaseConnection()
	.then(() => {
		databaseConnectionReady = true;
		logger.info({ event: "database_connected" }, "Database connection verified");
	})
	.then(async () => {
		await verifyDatabaseSchema();
		databaseSchemaReady = true;
		logger.info({ event: "database_schema_verified", requiredTables: 4, missingTables: 0, missingColumns: 0 }, "Database schema verified");
	})
	.catch((error: unknown) => {
		databaseConnectionReady = false;
		databaseSchemaReady = false;
		const context = errorContext(error);
		if (error instanceof DatabaseSchemaError) {
			logger.error({ ...context, event: "database_schema_error", table: error.missingColumns[0]?.table ?? error.missingTables[0], column: error.missingColumns[0]?.column, missingTables: error.missingTables, missingColumns: error.missingColumns }, "Database schema validation failed");
			return;
		}
		logger.error({ ...context, event: "database_connection_failed" }, "Database connection failed");
	});

const app = createApp({
	pool, sessionRepository, authRepository, dashboardRepository, monitoringSelections, tenantEngine,
	monitoring: monitoringRef,
	isActiveAudioAuthorized: (clientId, file) => isActiveAudioAuthorized(clientId, file),
	onlineUserIds: () => presenceRef.onlineUserIds(),
	isReady: () => isRuntimeReady({
		databaseConnectionReady,
		databaseSchemaReady,
		tenantMonitoringReady: tenantEngine.isReady(),
		tenantPollingReady,
		shuttingDown,
	}),
	isShuttingDown: () => shuttingDown,
});
const server = http.createServer(app);
const socketRuntime = createSocketServer({ server, sessions: sessionRepository, pool, engine: tenantEngine, selections: monitoringSelections });
const { io, presence, monitoring } = socketRuntime;
monitoringRef.notifyReset = monitoring.notifyReset;
monitoringRef.notifyAudioError = monitoring.notifyAudioError;
presenceRef.onlineUserIds = presence.onlineUserIds;
let activeAlerts: ActiveAlert[] = [];
// Last event that was fully applied to activeAlerts. It is never moved to the
// table's maximum sno without processing every event up to that point.
let lastProcessedSno = 0;
let isChecking = false;
let stateReady = false;
let pollerStarted = false;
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

let notifyTenantAudioError = (_clientId: number, _message: ServerErrorPayload): void => undefined;

const sendAudioErrorToFrontend = (message: ServerErrorPayload, clientId?: number): void => {
	if (clientId !== undefined) {
		notifyTenantAudioError(clientId, message);
		return;
	}
	sendErrorToFrontend(message);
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

const reportAudioFailure = (error: Error, alert?: AudioContext, clientId?: number): void => {
	const context = alert ? `room=${alert.room} callType=${alert.callType} device=${alert.device_type}: ` : "";

	logger.error({ event: "audio_generation_failed", context, err: error }, "Audio generation failed");

	if (error.message === "getaddrinfo ENOTFOUND speech.platform.bing.com") {
		sendAudioErrorToFrontend({
			type: "AUDIO_GENERATION_FAILED",
			message: "Kindly check your internet , audio generate failed!",
			code: "AUDIO_GENERATION_FAILED",
		}, clientId);
	} else {
		sendAudioErrorToFrontend({
			type: "AUDIO_GENERATION_FAILED",
			message: "Audio generation failed. Please try again.",
			code: "AUDIO_GENERATION_FAILED",
		}, clientId);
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

const reportAudioDrop = (key: string, alert?: AudioContext, clientId?: number): void => {
	const context = alert ? `room=${alert.room} callType=${alert.callType} device=${alert.device_type}: ` : "";

	logger.warn({ event: "audio_queue_full", context, key }, "Audio queue full; alert remains active");

	sendAudioErrorToFrontend({
		type: "AUDIO_QUEUE_FULL",
		message: "Audio queue is full; audio generation was skipped. The alert is still active.",
		error: key,
	}, clientId);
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

notifyTenantAudioError = (clientId, message) => monitoring.notifyAudioError(clientId, message);
isActiveAudioAuthorized = (clientId, file) =>
	tenantEngine.isReady() &&
	isAuthorizedActiveAudio(tenantEngine.snapshot(clientId), file);

// Audio work is keyed per client so two tenants that share a room/device label
// cannot consume each other's audio-ready notification.
const audioRepairScheduler = new AudioRepairScheduler({
	maxPending: Math.min(ttsConfig.audio.queueMaxSize, 100),
	maxAttempts: 3,
	deadlineMs: 30000,
	baseDelayMs: 250,
	maxDelayMs: 2000,
	onDrop: (key, reason) => logger.warn({
		event: "audio_repair_dropped",
		key,
		reason,
	}, "Bounded audio repair was dropped"),
});

const tenantAudio = createTenantAudioCoordinator({
	engine: tenantEngine,
	monitoring,
	audioQueue,
	repairScheduler: audioRepairScheduler,
	reportFailure: reportAudioFailure,
	reportDrop: reportAudioDrop,
});

tenantEngine.subscribe((clientId, event) => {
	tenantAudio.enqueue(clientId, event);
});

const runtime = createRuntime({
	io,
	sessions: sessionRepository,
	engine: tenantEngine,
	pollIntervalMs: POLL_INTERVAL_MS,
	sessionValidationIntervalMs: environment.SESSION_VALIDATION_INTERVAL_MS,
	isShuttingDown: () => shuttingDown,
	onTenantAudioRecovery: (clientId) => tenantAudio.recover(clientId),
	onTenantPollingReady: (ready) => { tenantPollingReady = ready; },
	onDatabaseConnectionReady: (ready) => { databaseConnectionReady = ready; },
});
void runtime.start();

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
				runtime.dispose();
				tenantAudio.dispose();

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
