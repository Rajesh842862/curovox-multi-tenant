import bcrypt from "bcryptjs";
import { Pool, PoolConnection, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { sessionEvents } from "../session/sessionService";
import { createUserSchema, editUserSchema } from "./userValidation";
import { transactionRetry } from "../session/transactionRetry";

type CreateUser = z.infer<typeof createUserSchema>;
type EditUser = z.infer<typeof editUserSchema>;
type UserStatus = "active" | "inactive";

export class UserRepository {
	constructor(private readonly pool: Pool, private readonly onlineUserIds: () => number[]) {}

	async list(options: { search: string; clientId: number | null; status: string; permission: string; presence: string; page: number; pageSize: number }) {
		const online = this.onlineUserIds().filter((id) => Number.isSafeInteger(id) && id > 0);
		const pattern = `%${options.search.replace(/[\\%_]/g, "\\$&")}%`;
		const filters = ["u.role = 'user'"];
		const values: (string | number)[] = [];
		if (options.search) {
			filters.push("(u.name LIKE ? OR u.email LIKE ? OR c.client_code LIKE ? OR c.client_name LIKE ?)");
			values.push(pattern, pattern, pattern, pattern);
		}
		if (options.clientId !== null) { filters.push("u.client_id = ?"); values.push(options.clientId); }
		if (options.status) { filters.push("u.status = ?"); values.push(options.status); }
		if (options.permission) { filters.push("u.reset_permission = ?"); values.push(options.permission); }
		if (options.presence === "online") {
			if (!online.length) filters.push("1 = 0");
			else { filters.push(`u.id IN (${online.map(() => "?").join(",")})`); values.push(...online); }
		} else if (options.presence === "offline" && online.length) {
			filters.push(`u.id NOT IN (${online.map(() => "?").join(",")})`); values.push(...online);
		}
		const where = `WHERE ${filters.join(" AND ")}`;
		const [counts] = await this.pool.query<RowDataPacket[]>(
			`SELECT COUNT(*) AS total FROM users u JOIN clients c ON c.id = u.client_id ${where}`, values
		);
		const [rows] = await this.pool.query<RowDataPacket[]>(
			`SELECT u.id, u.name, u.email, u.client_id AS clientId, c.client_code AS clientCode,
			 c.client_name AS clientName, u.reset_permission AS resetPermission, u.status,
			 u.created_at AS createdAt, u.updated_at AS updatedAt
			 FROM users u JOIN clients c ON c.id = u.client_id ${where}
			 ORDER BY u.name, u.id LIMIT ? OFFSET ?`,
			[...values, options.pageSize, (options.page - 1) * options.pageSize]
		);
		const [summary] = await this.pool.query<RowDataPacket[]>(
			`SELECT COUNT(*) AS totalUsers, COALESCE(SUM(status = 'active'),0) AS activeUsers,
			 COALESCE(SUM(status = 'inactive'),0) AS inactiveUsers FROM users WHERE role = 'user'`
		);
		const [onlineCount] = online.length ? await this.pool.query<RowDataPacket[]>(
			`SELECT COUNT(*) AS count FROM users WHERE role = 'user' AND id IN (${online.map(() => "?").join(",")})`, online
		) : [[{ count: 0 }]];
		const onlineSet = new Set(online);
		return {
			users: rows.map((row) => ({ ...row, online: onlineSet.has(Number(row.id)) })),
			total: Number(counts[0].total),
			summary: { totalUsers: Number(summary[0].totalUsers), activeUsers: Number(summary[0].activeUsers),
				inactiveUsers: Number(summary[0].inactiveUsers), onlineUsers: Number(onlineCount[0].count) },
			page: options.page, pageSize: options.pageSize,
		};
	}

	async clientOptions(includeInactive = false) {
		const [rows] = await this.pool.execute<RowDataPacket[]>(
			`SELECT id, client_code AS clientCode, client_name AS clientName FROM clients
			 WHERE (? = 1 OR status = 'active') ORDER BY client_name,id`, [includeInactive ? 1 : 0]
		);
		return rows;
	}

	async get(id: number) {
		const [rows] = await this.pool.execute<RowDataPacket[]>(
			`SELECT u.id, u.name, u.email, u.client_id AS clientId, c.client_code AS clientCode,
			 c.client_name AS clientName, u.reset_permission AS resetPermission, u.status,
			 u.created_at AS createdAt, u.updated_at AS updatedAt
			 FROM users u JOIN clients c ON c.id = u.client_id WHERE u.id = ? AND u.role = 'user'`, [id]
		);
		return rows[0] ? { ...rows[0], online: this.onlineUserIds().includes(id) } : null;
	}

	async create(input: CreateUser) {
		const hash = await bcrypt.hash(input.password, 12);
		const connection = await this.pool.getConnection();
		try {
			await connection.beginTransaction();
			const [clients] = await connection.execute<RowDataPacket[]>("SELECT status FROM clients WHERE id = ? FOR UPDATE", [input.clientId]);
			if (!clients.length || clients[0].status !== "active") { await connection.rollback(); return null; }
			const [result] = await connection.execute<ResultSetHeader>(
				`INSERT INTO users (client_id,name,email,password_hash,role,reset_permission,status)
				 VALUES (?,?,?,?,'user',?,?)`,
				[input.clientId, input.name, input.email, hash, input.resetPermission, input.status]
			);
			await connection.commit();
			return this.get(result.insertId);
		} catch (error) { await connection.rollback(); throw error; }
		finally { connection.release(); }
	}

	async edit(id: number, input: EditUser) {
		const updated = await this.mutateAndRevoke(id, input.status === "inactive" ? "user_inactive" : null, async (connection) => {
			await connection.execute(
				`UPDATE users SET name = ?, email = ?, reset_permission = ?, status = COALESCE(?, status)
				 WHERE id = ? AND role = 'user'`,
				[input.name, input.email, input.resetPermission, input.status ?? null, id]
			);
		});
		if (!updated) return null;
		const user = await this.get(id);
		if (user) sessionEvents.emit("user-authorization-changed", id);
		return user;
	}

	/** Lock client, then user, consistently with session creation and deactivation. */
	private async lockUser(connection: PoolConnection, id: number): Promise<boolean> {
		const [initial] = await connection.execute<RowDataPacket[]>("SELECT client_id FROM users WHERE id = ? AND role = 'user'", [id]);
		if (!initial.length || initial[0].client_id == null) return false;
		const clientId = Number(initial[0].client_id);
		const [clients] = await connection.execute<RowDataPacket[]>("SELECT id FROM clients WHERE id = ? FOR UPDATE", [clientId]);
		if (!clients.length) return false;
		const [users] = await connection.execute<RowDataPacket[]>(
			"SELECT id FROM users WHERE id = ? AND client_id = ? AND role = 'user' FOR UPDATE", [id, clientId]
		);
		return users.length > 0;
	}

	async setStatus(id: number, status: UserStatus): Promise<boolean> {
		return this.mutateAndRevoke(id, status === "inactive" ? "user_inactive" : null, async (connection) => {
			await connection.execute("UPDATE users SET status = ? WHERE id = ? AND role = 'user'", [status, id]);
		});
	}

	async resetPassword(id: number, password: string): Promise<boolean> {
		const hash = await bcrypt.hash(password, 12);
		return this.mutateAndRevoke(id, "password_reset", async (connection) => {
			await connection.execute("UPDATE users SET password_hash = ? WHERE id = ? AND role = 'user'", [hash, id]);
		});
	}

	async forceLogout(id: number): Promise<boolean> {
		return this.mutateAndRevoke(id, "force_logout", async () => {});
	}

	private async mutateAndRevoke(
		id: number, reason: "user_inactive" | "password_reset" | "force_logout" | null,
		mutate: (connection: PoolConnection) => Promise<void>
	): Promise<boolean> {
		const updated = await transactionRetry(this.pool, "user_management", async (connection) => {
			if (!await this.lockUser(connection, id)) return false;
			await mutate(connection);
			if (reason) await connection.execute(
				`UPDATE user_sessions SET session_status = 'revoked', logout_reason = ?, logout_at = UTC_TIMESTAMP()
				 WHERE user_id = ? AND session_status = 'active'`, [reason, id]
			);
			return true;
		});
		if (updated && reason) sessionEvents.emit("user-revoked", id, reason);
		return updated;
	}
}
