import { describe, expect, it, vi } from "vitest";
import { authenticateSessionResult, revokeAllUserSessions, revokeSession } from "../session/sessionService";
import { resolveReportClient } from "../reporting/reportAccess";
import type { AuthenticatedIdentity } from "../auth/auth.types";
import type { SessionRepository } from "../session/session.types";

const user: AuthenticatedIdentity = {
	id: 7,
	name: "Synthetic User",
	email: "synthetic@example.test",
	role: "user",
	clientId: 101,
	clientCode: "TENANT-A",
	resetPermission: "allowed",
};

const admin: AuthenticatedIdentity = {
	...user,
	id: 1,
	role: "super_admin",
	clientId: null,
	clientCode: null,
};

const sessionRepository = (): SessionRepository => ({
	createSession: vi.fn(async () => undefined),
	findActiveSession: vi.fn(async () => ({ authenticated: true, identity: user })),
	touchSession: vi.fn(async () => undefined),
	logoutSession: vi.fn(async () => true),
	revokeUserSessions: vi.fn(async () => 2),
	expireSession: vi.fn(async () => undefined),
});

const poolFor = (rows: unknown[]) => ({
	execute: vi.fn(async () => [rows]),
}) as never;

describe("Phase 5 authentication and report access characterization", () => {
	it("revalidates an authenticated session and touches only the authorized session", async () => {
		const repository = sessionRepository();
		const result = await authenticateSessionResult(repository, "synthetic-token", new Date("2026-12-19T12:00:00Z"));

		expect(result).toEqual({ authenticated: true, identity: user });
		expect(repository.touchSession).toHaveBeenCalledTimes(1);
		expect(repository.findActiveSession).toHaveBeenCalledTimes(1);
	});

	it("emits revocation behavior for one session and all sessions", async () => {
		const repository = sessionRepository();
		const oneRevoked = await revokeSession(repository, "synthetic-token", "manual_logout");
		const allRevoked = await revokeAllUserSessions(repository, user.id);

		expect(oneRevoked).toBe(true);
		expect(allRevoked).toBe(2);
		expect(repository.logoutSession).toHaveBeenCalledTimes(1);
		expect(repository.revokeUserSessions).toHaveBeenCalledWith(user.id, "force_logout", expect.any(Date));
	});

	it("allows a client user to resolve only its own active report client", async () => {
		const pool = poolFor([{ id: 101, client_code: "TENANT-A", client_name: "Tenant A", status: "active" }]);
		const result = await resolveReportClient({ authenticatedIdentity: user, query: {} }, pool);

		expect(result).toEqual({ client: { id: 101, clientCode: "TENANT-A", clientName: "Tenant A" } });
		expect(pool.execute).toHaveBeenCalledWith(expect.stringContaining("WHERE id = ?"), [101]);
	});

	it("rejects a client user attempting to change report tenant scope", async () => {
		const result = await resolveReportClient({
			authenticatedIdentity: user,
			query: { clientId: "202" },
		}, poolFor([]));

		expect(result).toMatchObject({ status: 403, code: "REPORT_SCOPE_FORBIDDEN" });
	});

	it("requires a selected active client for Super Admin reports", async () => {
		const missing = await resolveReportClient({ authenticatedIdentity: admin, query: {} }, poolFor([]));
		const inactive = await resolveReportClient({
			authenticatedIdentity: admin,
			query: { clientId: "202" },
		}, poolFor([{ id: 202, client_code: "TENANT-B", client_name: "Tenant B", status: "inactive" }]));

		expect(missing).toMatchObject({ status: 400, code: "REPORT_CLIENT_REQUIRED" });
		expect(inactive).toMatchObject({ status: 403, code: "REPORT_CLIENT_INACTIVE" });
	});
});
