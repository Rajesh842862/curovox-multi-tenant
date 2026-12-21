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

  /**
   * Resolve one batch using the database's comparison and collation rules.
   * The derived request table keeps the original input value beside each
   * result, so callers do not need to reproduce MariaDB collation behavior in
   * JavaScript.
   */
  async resolveMany(clientCodes: readonly (string | null | undefined)[]): Promise<Map<string, ActiveClient | null>> {
    const validCodes = clientCodes.filter(
      (clientCode): clientCode is string =>
        typeof clientCode === "string" && clientCode.trim().length > 0,
    );
    const resolved = new Map<string, ActiveClient | null>();
    if (validCodes.length === 0) return resolved;

    const requestedRows = validCodes
      .map((_, index) => index === 0 ? "SELECT ? AS requested_code" : "UNION ALL SELECT ?")
      .join(" ");
    const [rows] = await this.pool.execute<RowDataPacket[]>(
      `SELECT requested.requested_code, c.id, c.client_code
       FROM (${requestedRows}) AS requested
       LEFT JOIN clients c
         ON c.client_code = requested.requested_code
        AND c.status = 'active'`,
      validCodes,
    );

    for (const row of rows) {
      const requestedCode = String(row.requested_code);
      resolved.set(
        requestedCode,
        row.id == null
          ? null
          : { id: Number(row.id), clientCode: String(row.client_code) },
      );
    }

    return resolved;
  }
}
