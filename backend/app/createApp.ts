import express, { Express } from "express";
import { randomUUID } from "crypto";
import cors from "cors";
import helmet from "helmet";
import pinoHttp from "pino-http";
import { Pool } from "mysql2/promise";
import { createAudioRouter } from "../routes/audioRoute";
import createWeeklyReportRouter from "../routes/weeklyReportRoute";
import createReportRouter from "../routes/reportRoute";
import { createAuthRouter } from "../routes/authRoute";
import { createDashboardRouter } from "../routes/dashboardRoute";
import { createClientRouter } from "../routes/clientRoute";
import { createUserRouter } from "../routes/userRoute";
import { createUnknownEventsRouter } from "../routes/unknownEventsRoute";
import { createResetRouter } from "../routes/resetRoute";
import { MySqlUnknownEventsRepository } from "../unknownEvents/unknownEventsRepository";
import { ClientRepository } from "../clients/clientRepository";
import { UserRepository } from "../users/userRepository";
import { MySqlDashboardRepository } from "../dashboard/dashboardRepository";
import { AuthRepository } from "../auth/auth.types";
import { SessionRepository } from "../session/session.types";
import { MonitoringSelectionStore } from "../session/monitoringSelection";
import { TenantMonitoringEngine } from "../service/tenantMonitoringEngine";
import { publicDir, audioDir } from "../config/paths";
import { environment } from "../config/environment";
import { logger } from "../config/logger";
import { httpErrorHandler } from "../middleware/httpErrorHandler";
import { ServerErrorPayload } from "../types";

export interface MonitoringAppCallbacks {
	notifyReset(clientId: number): void;
	notifyAudioError(clientId: number, message: ServerErrorPayload): void;
}

export interface CreateAppOptions {
	pool: Pool;
	sessionRepository: SessionRepository;
	authRepository: AuthRepository;
	dashboardRepository: MySqlDashboardRepository;
	monitoringSelections: MonitoringSelectionStore;
	tenantEngine: TenantMonitoringEngine;
	monitoring: MonitoringAppCallbacks;
	isActiveAudioAuthorized(clientId: number, file: string): boolean;
	onlineUserIds(): number[];
	isReady(): boolean;
	isShuttingDown(): boolean;
}

export function createApp(options: CreateAppOptions): Express {
	const app = express();
	app.set("trust proxy", "loopback");

	app.use(cors({
		origin: environment.FRONTEND_URL,
		credentials: true,
		methods: ["GET", "POST", "PUT", "PATCH", "DELETE"],
	}));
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
			ignore: (req) => req.path.startsWith("/socket.io") || req.path.startsWith("/audio/"),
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
			req: (req) => ({ method: req.method, url: typeof req.url === "string" ? req.url.split("?")[0] : "", id: req.id }),
			res: (res) => ({ statusCode: res.statusCode }),
		},
	}));
	app.use(express.json({ limit: "100kb" }));
	app.use("/audio", createAudioRouter(
		options.sessionRepository,
		options.pool,
		options.monitoringSelections,
		audioDir,
		options.isActiveAudioAuthorized,
	));
	app.use(express.static(publicDir));
	app.get("/", (_req, res) => { res.status(200).json({ success: true }); });
	app.get("/health/live", (_req, res) => {
		res.status(200).json({ success: true, status: "live" });
	});
	app.get("/health/ready", (_req, res) => {
		const ready = options.isReady() && !options.isShuttingDown();
		res.status(ready ? 200 : 503).json({
			success: ready,
			status: ready ? "ready" : "not_ready",
		});
	});
	app.use("/api/report", createReportRouter(options.sessionRepository));
	app.use("/api/auth", createAuthRouter(options.authRepository, options.sessionRepository));
	app.use("/api", createWeeklyReportRouter(options.sessionRepository));
	app.use("/api/admin/dashboard", createDashboardRouter(options.dashboardRepository, options.sessionRepository));
	app.use("/api/admin/clients", createClientRouter(new ClientRepository(options.pool), options.sessionRepository));
	app.use("/api/admin/users", createUserRouter(new UserRepository(options.pool, options.onlineUserIds), options.sessionRepository));
	app.use("/api/admin/unknown-events", createUnknownEventsRouter(
		new MySqlUnknownEventsRepository(options.pool),
		options.sessionRepository,
	));
	app.use("/api/reset-alerts", createResetRouter(
		options.sessionRepository,
		options.tenantEngine,
		options.monitoringSelections,
		(clientId) => options.monitoring.notifyReset(clientId),
	));
	app.use(httpErrorHandler);

	return app;
}
