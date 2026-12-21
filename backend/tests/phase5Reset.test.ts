import express from "express";
import request from "supertest";
import { describe, expect, it, vi } from "vitest";
import { createResetRouter } from "../routes/resetRoute";
import { hashSessionToken } from "../session/sessionService";
import type { AuthenticatedIdentity } from "../auth/auth.types";
import type { SessionRepository } from "../session/session.types";

const makeRepository = (identity: AuthenticatedIdentity): SessionRepository => ({
	createSession: vi.fn(async () => undefined),
	findActiveSession: vi.fn(async () => ({ authenticated: true, identity })),
	touchSession: vi.fn(async () => undefined),
	logoutSession: vi.fn(async () => true),
	revokeUserSessions: vi.fn(async () => 0),
	expireSession: vi.fn(async () => undefined),
});

const appFor = (
	identity: AuthenticatedIdentity,
	engine = { resetClient: vi.fn(async () => 1) },
	selections = { has: vi.fn(() => true) },
) => {
	const app = express();
	app.use(express.json());
	app.use("/api/reset-alerts", createResetRouter(
		makeRepository(identity),
		engine as never,
		selections as never,
		vi.fn(),
	));
	return { app, engine, selections };
};

const baseUser: AuthenticatedIdentity = {
	id: 7,
	name: "Synthetic User",
	email: "synthetic@example.test",
	role: "user",
	clientId: 101,
	clientCode: "TENANT-A",
	resetPermission: "allowed",
};

const superAdmin: AuthenticatedIdentity = {
	...baseUser,
	id: 1,
	role: "super_admin",
	clientId: null,
	clientCode: null,
};

describe("Phase 5 reset authorization characterization", () => {
	it("resets only the authenticated client for an authorized Client User", async () => {
		const { app, engine } = appFor(baseUser);
		const response = await request(app)
			.post("/api/reset-alerts")
			.set("Cookie", [
				"curovox_session=synthetic-token",
				"curovox_csrf=synthetic-csrf",
			])
			.set("x-csrf-token", "synthetic-csrf")
			.send({});

		expect(response.status).toBe(200);
		expect(response.body).toMatchObject({ success: true, clientId: 101 });
		expect(engine.resetClient).toHaveBeenCalledWith(101, undefined);
	});

	it("denies reset when Client User permission is blocked", async () => {
		const { app, engine } = appFor({ ...baseUser, resetPermission: "blocked" });
		const response = await request(app)
			.post("/api/reset-alerts")
			.set("Cookie", "curovox_session=synthetic-token; curovox_csrf=synthetic-csrf")
			.set("x-csrf-token", "synthetic-csrf")
			.send({});

		expect(response.status).toBe(403);
		expect(engine.resetClient).not.toHaveBeenCalled();
	});

	it("requires the same selected monitoring tab for Super Admin reset", async () => {
		const { app, engine, selections } = appFor(superAdmin);
		const response = await request(app)
			.post("/api/reset-alerts")
			.set("Cookie", "curovox_session=synthetic-token; curovox_csrf=synthetic-csrf")
			.set("x-csrf-token", "synthetic-csrf")
			.set("x-monitor-tab-id", "tab-a")
			.send({ clientId: 202 });

		expect(response.status).toBe(200);
		expect(response.body.clientId).toBe(202);
		expect(selections.has).toHaveBeenCalledWith(hashSessionToken("synthetic-token"), "tab-a", 202);
		expect(engine.resetClient).toHaveBeenCalledWith(202, expect.any(Function));
	});

	it("rejects Super Admin reset without a selected client", async () => {
		const { app, engine } = appFor(superAdmin);
		const response = await request(app)
			.post("/api/reset-alerts")
			.set("Cookie", "curovox_session=synthetic-token; curovox_csrf=synthetic-csrf")
			.set("x-csrf-token", "synthetic-csrf")
			.send({});

		expect(response.status).toBe(400);
		expect(engine.resetClient).not.toHaveBeenCalled();
	});
});
