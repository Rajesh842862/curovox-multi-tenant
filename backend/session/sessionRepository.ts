import { Pool, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { AuthenticatedIdentity } from "../auth/auth.types";
import {
	LogoutReason,
	SessionAuthenticationResult,
	SessionRepository,
} from "./session.types";
import { InvalidCredentialsError } from "../auth/authService";
import { transactionRetry } from "./transactionRetry";
import { environment } from "../config/environment";

interface IdentityRow extends RowDataPacket {
	id: number;
	name: string;
	email: string;
	role: "super_admin" | "user";
	client_id: number | null;
	client_code: string | null;
	reset_permission: "allowed" | "blocked";
}

const toIdentity = (row: IdentityRow): AuthenticatedIdentity => ({
	id: row.id,
	name: row.name,
	email: row.email,
	role: row.role,
	clientId: row.client_id,
	clientCode: row.client_code,
	resetPermission: row.reset_permission,
});

const sqlDate = (date: Date): string => date.toISOString().slice(0, 19).replace("T", " ");

export class MySqlSessionRepository implements SessionRepository {
	constructor(private readonly pool: Pool) {}

	async createSession(session: {
		sessionId: string;
		userId: number;
		loginAt: Date;
		expiresAt: Date;
		verifiedPasswordHash: string;
	}): Promise<void> {
		const connection = await this.pool.getConnection();
		try {
			await connection.beginTransaction();
			const [initial] = await connection.execute<RowDataPacket[]>(
				"SELECT client_id FROM users WHERE id = ?", [session.userId]
			);
			if (!initial.length) throw new InvalidCredentialsError();
			const clientId = initial[0].client_id as number | null;
			// Both login and deactivation lock the client before touching sessions.
			if (clientId !== null) {
				const [clients] = await connection.execute<RowDataPacket[]>(
					"SELECT status FROM clients WHERE id = ? FOR UPDATE", [clientId]
				);
				if (!clients.length || clients[0].status !== "active") throw new InvalidCredentialsError();
			}
			const [users] = await connection.execute<RowDataPacket[]>(
				"SELECT status, role, client_id, password_hash FROM users WHERE id = ? FOR UPDATE", [session.userId]
			);
			if (!users.length || users[0].status !== "active" || users[0].client_id !== clientId ||
				users[0].password_hash !== session.verifiedPasswordHash ||
				(users[0].role === "user" && clientId === null)) throw new InvalidCredentialsError();
			await connection.execute(
			`INSERT INTO user_sessions
				(session_id, user_id, login_at, last_activity_at, expires_at, session_status)
			 VALUES (?, ?, ?, ?, ?, 'active')`,
			[
				session.sessionId,
				session.userId,
				sqlDate(session.loginAt),
				sqlDate(session.loginAt),
				sqlDate(session.expiresAt),
			]
			);
			await connection.commit();
		} catch (error) {
			await connection.rollback();
			throw error;
		} finally {
			connection.release();
		}
	}

	async findActiveSession(sessionId: string, now: Date): Promise<SessionAuthenticationResult> {
		return transactionRetry(this.pool, "session_authentication", async (connection) => {
			// Discover immutable ownership first; locking reads below revalidate it.
			const [initial] = await connection.execute<RowDataPacket[]>(
				`SELECT s.user_id, u.client_id FROM user_sessions s
				 JOIN users u ON u.id = s.user_id WHERE s.session_id = ?`, [sessionId]
			);
			if (!initial.length) return { authenticated: false, reason: "invalid" };
			const userId = Number(initial[0].user_id);
			const clientId = initial[0].client_id as number | null;
			let client: RowDataPacket | undefined;
			if (clientId !== null) {
				const [clients] = await connection.execute<RowDataPacket[]>(
					"SELECT status, client_code FROM clients WHERE id = ? FOR UPDATE", [clientId]
				);
				client = clients[0];
			}
			const [users] = await connection.execute<RowDataPacket[]>(
				"SELECT id, name, email, role, status, client_id, reset_permission FROM users WHERE id = ? FOR UPDATE",
				[userId]
			);
			const user = users[0];
			if (!user || user.client_id !== clientId) {
				return { authenticated: false, reason: "invalid" };
			}
			const [sessions] = await connection.execute<RowDataPacket[]>(
				"SELECT session_status, expires_at > ? AS unexpired FROM user_sessions WHERE session_id = ? AND user_id = ? FOR UPDATE",
				[sqlDate(now), sessionId, userId]
			);
			const session = sessions[0];
			if (!session) return { authenticated: false, reason: "invalid" };
			if (session.session_status !== "active") {
				const reason = session.session_status === "logged_out"
					? "logged_out"
					: session.session_status === "revoked"
						? "revoked"
						: "expired";
				return { authenticated: false, reason };
			}
			const inactiveUser = user.status !== "active";
			const inactiveClient = user.role === "user" && (!client || client.status !== "active");
			if (inactiveUser || inactiveClient) {
				await connection.execute(
					"UPDATE user_sessions SET session_status = 'revoked', logout_reason = ?, logout_at = ? WHERE session_id = ? AND session_status = 'active'",
					[inactiveUser ? "user_inactive" : "client_inactive", sqlDate(now), sessionId]
				);
				return {
					authenticated: false,
					reason: inactiveUser ? "user_inactive" : "client_inactive",
				};
			}
			if (!Number(session.unexpired)) {
				await connection.execute(
					"UPDATE user_sessions SET session_status = 'expired', logout_reason = 'session_expired', logout_at = ? WHERE session_id = ? AND session_status = 'active'",
					[sqlDate(now), sessionId]
				);
				return { authenticated: false, reason: "expired" };
			}
			return {
				authenticated: true,
				identity: toIdentity({
					...user,
					client_code: user.role === "user" ? client?.client_code ?? null : null,
				} as IdentityRow),
			};
		});
	}

	async touchSession(sessionId: string, now: Date): Promise<void> {
		await this.pool.execute(
			`UPDATE user_sessions
			 SET last_activity_at = ?
			 WHERE session_id = ? AND session_status = 'active' AND expires_at > ?
			   AND last_activity_at < DATE_SUB(?, INTERVAL ${environment.SESSION_ACTIVITY_TOUCH_INTERVAL_MINUTES} MINUTE)`,
			[sqlDate(now), sessionId, sqlDate(now), sqlDate(now)]
		);
	}

	async logoutSession(sessionId: string, reason: LogoutReason, now: Date): Promise<boolean> {
		const [result] = await this.pool.execute<ResultSetHeader>(
			`UPDATE user_sessions
			 SET session_status = 'logged_out', logout_reason = ?, logout_at = ?
			 WHERE session_id = ? AND session_status = 'active'`,
			[reason, sqlDate(now), sessionId]
		);
		return result.affectedRows > 0;
	}

	async revokeUserSessions(userId: number, reason: LogoutReason, now: Date): Promise<number> {
		const [result] = await this.pool.execute<ResultSetHeader>(
			`UPDATE user_sessions
			 SET session_status = 'revoked', logout_reason = ?, logout_at = ?
			 WHERE user_id = ? AND session_status = 'active'`,
			[reason, sqlDate(now), userId]
		);
		return result.affectedRows;
	}

	async expireSession(sessionId: string, now: Date): Promise<void> {
		await this.pool.execute(
			`UPDATE user_sessions
			 SET session_status = 'expired', logout_reason = 'session_expired', logout_at = ?
			 WHERE session_id = ? AND session_status = 'active' AND expires_at <= ?`,
			[sqlDate(now), sessionId, sqlDate(now)]
		);
	}
}
