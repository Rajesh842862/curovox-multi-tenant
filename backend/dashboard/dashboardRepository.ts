import { Pool, RowDataPacket } from "mysql2/promise";

export interface DashboardSummary {
	totalClients: number;
	activeClients: number;
	totalUsers: number;
	unknownEvents: number;
}

export interface DashboardClient {
	id: number;
	clientCode: string;
	clientName: string;
	status: "active" | "inactive";
	totalUsers: number;
	activeUsers: number;
}

export interface DashboardRepository {
	getSummary(): Promise<DashboardSummary>;
	listClients(search?: string): Promise<DashboardClient[]>;
}

interface CountRow extends RowDataPacket {
	count: number | string;
}

interface ClientRow extends RowDataPacket {
	id: number;
	client_code: string;
	client_name: string;
	status: "active" | "inactive";
	total_users: number | string;
	active_users: number | string;
}

export class MySqlDashboardRepository implements DashboardRepository {
	constructor(private readonly pool: Pool) {}

	async getSummary(): Promise<DashboardSummary> {
		const [[clientCounts], [userCounts], [unknownCounts]] = await Promise.all([
			this.pool.execute<CountRow[]>(
				`SELECT COUNT(*) AS total_count,
					SUM(CASE WHEN status = 'active' THEN 1 ELSE 0 END) AS active_count
				 FROM clients`
			),
			this.pool.execute<CountRow[]>("SELECT COUNT(*) AS count FROM users"),
			this.pool.execute<CountRow[]>(
				`SELECT COUNT(*) AS count
				 FROM ncb_esp n
				 LEFT JOIN clients c ON c.client_code = n.client_code
				 WHERE n.client_code IS NULL OR TRIM(n.client_code) = '' OR c.id IS NULL OR c.status <> 'active'`
			),
		]);

		return {
			totalClients: Number(clientCounts[0]?.total_count ?? 0),
			activeClients: Number(clientCounts[0]?.active_count ?? 0),
			totalUsers: Number(userCounts[0]?.count ?? 0),
			unknownEvents: Number(unknownCounts[0]?.count ?? 0),
		};
	}

	async listClients(search = ""): Promise<DashboardClient[]> {
		const [rows] = await this.pool.execute<ClientRow[]>(
			`SELECT c.id, c.client_code, c.client_name, c.status,
				COUNT(u.id) AS total_users,
				SUM(CASE WHEN u.status = 'active' THEN 1 ELSE 0 END) AS active_users
			 FROM clients c
			 LEFT JOIN users u ON u.client_id = c.id
			 WHERE (? = '' OR c.client_code LIKE ? OR c.client_name LIKE ?)
			 GROUP BY c.id, c.client_code, c.client_name, c.status
			 ORDER BY c.client_name ASC`,
			[search, `%${search}%`, `%${search}%`]
		);

		return rows.map((row) => ({
			id: row.id,
			clientCode: row.client_code,
			clientName: row.client_name,
			status: row.status,
			totalUsers: Number(row.total_users),
			activeUsers: Number(row.active_users),
		}));
	}
}
