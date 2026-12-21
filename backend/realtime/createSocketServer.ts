import http from "http";
import { Server } from "socket.io";
import { pool as defaultPool } from "../config/db";
import { environment } from "../config/environment";
import { authenticateSession } from "../session/sessionService";
import { SessionRepository } from "../session/session.types";
import { installMonitoringNamespace } from "../session/monitoringNamespace";
import { installPresenceNamespace } from "../session/presence";
import { MonitoringSelectionStore } from "../session/monitoringSelection";
import { TenantMonitoringEngine } from "../service/tenantMonitoringEngine";
import { audioFileIsReady } from "../service/ttsService";
import { rejectRootNamespace } from "./rootNamespacePolicy";

export interface SocketServerOptions {
	server: http.Server;
	sessions: SessionRepository;
	pool?: typeof defaultPool;
	engine: TenantMonitoringEngine;
	selections: MonitoringSelectionStore;
}

export function createSocketServer(options: SocketServerOptions) {
	const io = new Server(options.server, {
		cors: {
			origin: environment.FRONTEND_URL,
			credentials: true,
			methods: ["GET", "POST"],
		},
	});
	const pool = options.pool ?? defaultPool;
	const presence = installPresenceNamespace(io, options.sessions, pool);
	const monitoring = installMonitoringNamespace(
		io,
		options.sessions,
		pool,
		options.engine,
		options.selections,
		(alert) => audioFileIsReady(alert.room, alert.device_type, alert.callType, alert.placeType),
	);

	io.use(async (socket, next) => {
		const cookieHeader = socket.handshake.headers.cookie ?? "";
		const sessionCookie = cookieHeader
			.split(";")
			.map((part) => part.trim())
			.find((part) => part.startsWith("curovox_session="))
			?.split("=")
			.slice(1)
			.join("=");
		await rejectRootNamespace(
			() => authenticateSession(options.sessions, sessionCookie),
			next,
		);
	});

	return { io, presence, monitoring };
}
