import { describe, expect, it, vi } from "vitest";
import http from "http";
import request from "supertest";
import { rejectRootNamespace, ROOT_NAMESPACE_REJECTION_MESSAGE } from "../realtime/rootNamespacePolicy";
import { createSocketServer } from "../realtime/createSocketServer";
import { createApp } from "../app/createApp";
import { createGracefulShutdown } from "../service/gracefulShutdown";
import { isRuntimeReady } from "../runtime/readiness";
import { installMonitoringNamespace } from "../session/monitoringNamespace";
import { installPresenceNamespace } from "../session/presence";
import type { AuthenticatedIdentity } from "../auth/auth.types";
import type { SessionRepository } from "../session/session.types";

const identity: AuthenticatedIdentity = {
	id: 7,
	name: "Synthetic User",
	email: "synthetic@example.test",
	role: "user",
	clientId: 101,
	clientCode: "TENANT-A",
	resetPermission: "allowed",
};

const repository: SessionRepository = {
	createSession: vi.fn(async () => undefined),
	findActiveSession: vi.fn(async () => ({ authenticated: true, identity })),
	touchSession: vi.fn(async () => undefined),
	logoutSession: vi.fn(async () => true),
	revokeUserSessions: vi.fn(async () => 0),
	expireSession: vi.fn(async () => undefined),
};

const namespaceHarness = () => {
	let middleware: ((socket: unknown, next: (error?: Error) => void) => void) | undefined;
	const namespace = {
		sockets: new Map(),
		use: vi.fn((handler) => { middleware = handler; }),
		on: vi.fn(),
		disconnectSockets: vi.fn(),
	};
	const io = { of: vi.fn(() => namespace) };
	return { io, namespace, getMiddleware: () => middleware! };
};

const socket = (cookie = "curovox_session=synthetic-token") => ({
	handshake: { headers: { cookie }, auth: { monitorTabId: "synthetic-tab" } },
	data: {},
	connected: true,
	id: "synthetic-socket",
	on: vi.fn(),
	emit: vi.fn(),
	disconnect: vi.fn(),
});

const runMiddleware = async (
	middleware: (socket: unknown, next: (error?: Error) => void) => void,
	socketValue: unknown,
) => new Promise<Error | undefined>((resolve) => {
	middleware(socketValue, resolve);
});

describe("Phase 5 Socket.IO authorization and lifecycle characterization", () => {
	it("keeps the authenticated root namespace explicitly rejected", async () => {
		const next = vi.fn();
		await rejectRootNamespace(async () => identity, next);
		expect(next).toHaveBeenCalledWith(expect.objectContaining({ message: ROOT_NAMESPACE_REJECTION_MESSAGE }));
	});

	it("rejects an unauthenticated root namespace connection", async () => {
		const next = vi.fn();
		await rejectRootNamespace(async () => null, next);
		expect(next).toHaveBeenCalledWith(expect.objectContaining({ message: "Unauthorized" }));
	});

	it("authenticates the /monitor namespace through the session repository", async () => {
		const harness = namespaceHarness();
		const engine = {
			subscribe: vi.fn(() => () => undefined),
			snapshot: vi.fn(() => []),
			isReady: vi.fn(() => true),
			waitForIdle: vi.fn(async () => undefined),
		};
		const pool = { execute: vi.fn(async () => [[{ id: 101 }]]) };
		installMonitoringNamespace(
			harness.io as never,
			repository,
			pool as never,
			engine as never,
			{ add: vi.fn(), remove: vi.fn() } as never,
			async () => true,
		);
		const error = await runMiddleware(harness.getMiddleware(), socket());

		expect(error).toBeUndefined();
		expect(repository.findActiveSession).toHaveBeenCalled();
	});

	it("rejects unauthenticated /monitor connections", async () => {
		const harness = namespaceHarness();
		const unauthenticated = {
			...repository,
			findActiveSession: vi.fn(async () => ({ authenticated: false as const, reason: "invalid" as const })),
		};
		installMonitoringNamespace(
			harness.io as never,
			unauthenticated,
			{ execute: vi.fn() } as never,
			{ subscribe: vi.fn(() => () => undefined) } as never,
			{ add: vi.fn(), remove: vi.fn() } as never,
			async () => true,
		);
		const error = await runMiddleware(harness.getMiddleware(), socket());

		expect(error?.message).toBe("Unauthorized");
	});

	it("authenticates the /presence namespace and keeps it separate from monitoring", async () => {
		const harness = namespaceHarness();
		installPresenceNamespace(
			harness.io as never,
			repository,
			{ execute: vi.fn(async () => [[{ remaining_us: 60_000_000 }]]) } as never,
		);
		const error = await runMiddleware(harness.getMiddleware(), socket());

		expect(error).toBeUndefined();
		expect(harness.io.of).toHaveBeenCalledWith("/presence");
	});

	it("runs shutdown steps once, continues after failure, and preserves ordering", async () => {
		const events: string[] = [];
		const shutdown = createGracefulShutdown({
			timeoutMs: 100,
			steps: [
				{ name: "first", run: () => { events.push("first"); } },
				{ name: "failed", run: () => { events.push("failed"); throw new Error("synthetic"); } },
				{ name: "last", run: () => { events.push("last"); } },
			],
			onComplete: (code) => events.push(`complete:${code}`),
		});

		expect(await shutdown("test")).toBe(false);
		expect(await shutdown("test-again")).toBe(false);
		expect(events).toEqual(["first", "failed", "last", "complete:1"]);
	});

	it("reports readiness only after database, tenant monitoring, and polling are ready", () => {
		const ready = {
			databaseConnectionReady: true,
			databaseSchemaReady: true,
			tenantMonitoringReady: true,
			tenantPollingReady: true,
			shuttingDown: false,
		};

		expect(isRuntimeReady(ready)).toBe(true);
		expect(isRuntimeReady({ ...ready, tenantPollingReady: false })).toBe(false);
		expect(isRuntimeReady({ ...ready, shuttingDown: true })).toBe(false);
	});

	it("wires the Express health routes and trusts only loopback proxy client IPs", async () => {
		const app = createApp({
			pool: {} as never,
			sessionRepository: repository,
			authRepository: {} as never,
			dashboardRepository: {} as never,
			monitoringSelections: {} as never,
			tenantEngine: {} as never,
			monitoring: { notifyReset: vi.fn(), notifyAudioError: vi.fn() },
			isActiveAudioAuthorized: () => false,
			onlineUserIds: () => [],
			isReady: () => false,
			isShuttingDown: () => false,
		});
		app.get("/__test/client-ip", (req, res) => res.status(200).json({ ip: req.ip }));

		const live = await request(app).get("/health/live");
		const ready = await request(app).get("/health/ready");
		const forwarded = await request(app)
			.get("/__test/client-ip")
			.set("X-Forwarded-For", "198.51.100.44, 203.0.113.27");
		const login = await request(app)
			.post("/api/auth/login")
			.set("X-Forwarded-For", "198.51.100.44, 203.0.113.27")
			.send({});

		expect(app.get("trust proxy")).toBe("loopback");
		expect(live.status).toBe(200);
		expect(live.body).toEqual({ success: true, status: "live" });
		expect(ready.status).toBe(503);
		expect(ready.body).toEqual({ success: false, status: "not_ready" });
		expect(forwarded.status).toBe(200);
		expect(forwarded.body).toEqual({ ip: "203.0.113.27" });
		expect(login.status).toBe(401);
	});

	it("wires both authenticated namespaces through the extracted Socket.IO composition", async () => {
		const server = http.createServer();
		const runtime = createSocketServer({
			server,
			sessions: repository,
			pool: { execute: vi.fn(async () => [[{ remaining_us: 60_000_000 }]]) } as never,
			engine: {
				subscribe: vi.fn(() => () => undefined),
				snapshot: vi.fn(() => []),
				isReady: vi.fn(() => true),
				waitForIdle: vi.fn(async () => undefined),
			} as never,
			selections: {} as never,
		});

		expect(runtime.io.of("/monitor")).toBeDefined();
		expect(runtime.io.of("/presence")).toBeDefined();
		expect(runtime.io.of("/monitor").sockets).toBeInstanceOf(Map);

		await new Promise<void>((resolve) => runtime.io.close(() => {
			server.close(() => resolve());
		}));
	});
});
