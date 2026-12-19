import { Pool, RowDataPacket } from "mysql2/promise";
import { ActiveClientResolver } from "../clients/activeClientResolver";
import { TenantAlertState } from "./tenantAlertState";
import { TenantEvent, TenantEventProcessor } from "./tenantEventProcessor";

/** Rebuild isolated state from one ordered database snapshot; never emits audio. */
export async function replayTenantEvents(pool: Pool, batchSize = 500): Promise<{
	state: TenantAlertState; lastProcessedSno: number;
}> {
	if (!Number.isSafeInteger(batchSize) || batchSize < 1) throw new Error("Invalid replay batch size.");
	const connection = await pool.getConnection();
	const state = new TenantAlertState();
	const processor = new TenantEventProcessor(new ActiveClientResolver(connection), state);
	let cursor = 0;
	try {
		await connection.beginTransaction();
		const [maximum] = await connection.query<RowDataPacket[]>("SELECT MAX(sno) AS maxSno FROM ncb_esp");
		const highWaterMark = Number(maximum[0]?.maxSno ?? 0);
		while (cursor < highWaterMark) {
			const [rows] = await connection.query<RowDataPacket[]>(
				"SELECT * FROM ncb_esp WHERE sno > ? AND sno <= ? ORDER BY sno ASC LIMIT ?",
				[cursor, highWaterMark, batchSize]
			);
			if (!rows.length) break;
			for (const row of rows) {
				await processor.process(row as TenantEvent);
				cursor = Number(row.sno);
			}
			if (rows.length < batchSize) break;
		}
		if (cursor < highWaterMark) throw new Error("Tenant history replay did not reach its high-water mark.");
		await connection.commit();
		return { state, lastProcessedSno: cursor };
	} catch (error) {
		await connection.rollback();
		throw error;
	} finally {
		connection.release();
	}
}

/**
 * Rebuild one reactivated client's state, including events from its inactive
 * period. The client lock keeps deactivation from racing this snapshot.
 */
export async function replayReactivatedClient(pool: Pool, clientId: number, batchSize = 500): Promise<{
	state: TenantAlertState; lastProcessedSno: number;
} | null> {
	if (!Number.isSafeInteger(clientId) || clientId < 1 || !Number.isSafeInteger(batchSize) || batchSize < 1) {
		throw new Error("Invalid client or replay batch size.");
	}
	const connection = await pool.getConnection();
	const state = new TenantAlertState();
	try {
		await connection.beginTransaction();
		const [clients] = await connection.execute<RowDataPacket[]>(
			"SELECT client_code, status FROM clients WHERE id = ? FOR UPDATE", [clientId]
		);
		if (!clients.length || clients[0].status !== "active") {
			await connection.commit();
			return null;
		}
		const [maximum] = await connection.query<RowDataPacket[]>("SELECT MAX(sno) AS maxSno FROM ncb_esp");
		const highWaterMark = Number(maximum[0]?.maxSno ?? 0);
		let cursor = 0;
		while (cursor < highWaterMark) {
			const [rows] = await connection.query<RowDataPacket[]>(
				"SELECT * FROM ncb_esp WHERE client_code = ? AND sno > ? AND sno <= ? ORDER BY sno ASC LIMIT ?",
				[clients[0].client_code, cursor, highWaterMark, batchSize]
			);
			if (!rows.length) break;
			for (const row of rows) {
				state.apply(clientId, row as TenantEvent);
				cursor = Number(row.sno);
			}
			if (rows.length < batchSize) break;
		}
		await connection.commit();
		return { state, lastProcessedSno: highWaterMark };
	} catch (error) {
		await connection.rollback();
		throw error;
	} finally {
		connection.release();
	}
}
