import { Pool, ResultSetHeader, RowDataPacket } from "mysql2/promise";
import { z } from "zod";
import { createClientSchema, editClientSchema } from "./clientValidation";
import { transactionRetry } from "../session/transactionRetry";

export type CreateClient = z.infer<typeof createClientSchema>;
export type EditClient = z.infer<typeof editClientSchema>;
export type ClientStatus = "active" | "inactive";

export class ClientRepository {
	constructor(private readonly pool: Pool) {}

	async list(search: string, status: string, page: number, pageSize: number) {
		const pattern = `%${search.replace(/[\\%_]/g, "\\$&")}%`;
		const where = `WHERE (? = '' OR c.status = ?)
			AND (? = '' OR c.client_code LIKE ? OR c.client_name LIKE ? OR c.email LIKE ? OR c.phone_number LIKE ?)`;
		const args = [status, status, search, pattern, pattern, pattern, pattern];
		const [counts] = await this.pool.query<RowDataPacket[]>(
			`SELECT COUNT(*) AS total FROM clients c ${where}`, args
		);
		const [rows] = await this.pool.query<RowDataPacket[]>(
			`SELECT c.id, c.client_code AS clientCode, c.client_name AS clientName, c.email,
			 c.phone_number AS phoneNumber, c.address, c.status, c.created_at AS createdAt,
			 c.updated_at AS updatedAt, COUNT(u.id) AS totalUsers,
			 SUM(CASE WHEN u.status = 'active' THEN 1 ELSE 0 END) AS activeUsers
			 FROM clients c LEFT JOIN users u ON u.client_id = c.id ${where}
			 GROUP BY c.id ORDER BY c.client_name, c.id LIMIT ? OFFSET ?`,
			[...args, pageSize, (page - 1) * pageSize]
		);
		const [summary] = await this.pool.query<RowDataPacket[]>(
			`SELECT COUNT(*) AS totalClients, COALESCE(SUM(status = 'active'), 0) AS activeClients,
			 COALESCE(SUM(status = 'inactive'), 0) AS inactiveClients FROM clients`
		);
		return { clients: rows, total: Number(counts[0].total), summary: summary[0], page, pageSize };
	}

	async get(id: number) {
		const [rows] = await this.pool.execute<RowDataPacket[]>(
			`SELECT c.id, c.client_code AS clientCode, c.client_name AS clientName, c.email,
			 c.phone_number AS phoneNumber, c.address, c.status, c.created_at AS createdAt,
			 c.updated_at AS updatedAt, COUNT(u.id) AS totalUsers,
			 SUM(CASE WHEN u.status = 'active' THEN 1 ELSE 0 END) AS activeUsers
			 FROM clients c LEFT JOIN users u ON u.client_id = c.id WHERE c.id = ? GROUP BY c.id`, [id]
		);
		return rows[0] ?? null;
	}

	async create(input: CreateClient) {
		const [result] = await this.pool.execute<ResultSetHeader>(
			`INSERT INTO clients (client_code, client_name, email, phone_number, address, status)
			 VALUES (?, ?, ?, ?, ?, ?)`,
			[input.clientCode, input.clientName, input.email, input.phoneNumber, input.address, input.status]
		);
		return this.get(result.insertId);
	}

	async edit(id: number, input: EditClient) {
		await this.pool.execute(
			`UPDATE clients SET client_name = ?, email = ?, phone_number = ?, address = ? WHERE id = ?`,
			[input.clientName, input.email, input.phoneNumber, input.address, id]
		);
		return this.get(id);
	}

	async setStatus(id: number, status: ClientStatus): Promise<boolean> {
		return transactionRetry(this.pool, "client_status", async (conn) => {
			const [rows] = await conn.execute<RowDataPacket[]>("SELECT id FROM clients WHERE id = ? FOR UPDATE", [id]);
			if (!rows.length) return false;
			await conn.execute("UPDATE clients SET status = ? WHERE id = ?", [status, id]);
			if (status === "inactive") {
				await conn.execute(
					`UPDATE user_sessions s INNER JOIN users u ON u.id = s.user_id
					 SET s.session_status = 'revoked', s.logout_reason = 'client_inactive', s.logout_at = UTC_TIMESTAMP()
					 WHERE u.client_id = ? AND s.session_status = 'active'`, [id]
				);
			}
			return true;
		});
	}
}
