import { Pool, RowDataPacket } from "mysql2/promise";

export interface ActiveClient {
  id: number;
  clientCode: string;
}

/**
 * Resolve event ownership using the database's client-code collation. Never
 * infer ownership from event location, or rewrite the stored event value.
 * Lookups are not cached, so deactivation is reflected on the next event.
 */
export class ActiveClientResolver {
  constructor(private readonly pool: Pick<Pool, "execute">) {}

  async resolve(clientCode: string | null | undefined): Promise<ActiveClient | null> {
    if (typeof clientCode !== "string" || clientCode.trim().length === 0) return null;
    const [rows] = await this.pool.execute<RowDataPacket[]>(
      "SELECT id, client_code FROM clients WHERE client_code = ? AND status = 'active' LIMIT 1",
      [clientCode],
    );
    if (!rows.length) return null;
    return { id: Number(rows[0].id), clientCode: String(rows[0].client_code) };
  }
}
