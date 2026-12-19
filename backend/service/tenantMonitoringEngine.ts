import { Pool, RowDataPacket } from "mysql2/promise";
import { ActiveClientResolver } from "../clients/activeClientResolver";
import { TenantAlertState } from "./tenantAlertState";
import { TenantEvent, TenantEventProcessor } from "./tenantEventProcessor";

type TenantEventListener = (clientId: number, event: TenantEvent) => void;
import { replayReactivatedClient, replayTenantEvents } from "./tenantReplay";

/**
 * Serializes startup, ordered polling and client lifecycle changes. It does not
 * itself authenticate subscribers or emit data and must not be exposed directly.
 */
export class TenantMonitoringEngine {
	private state = new TenantAlertState();
	private processor: TenantEventProcessor | null = null;
	private queue: Promise<void> = Promise.resolve();
	private readonly listeners = new Set<TenantEventListener>();

	constructor(private readonly pool: Pool, private readonly batchSize = 500) {
		if (!Number.isSafeInteger(batchSize) || batchSize < 1) throw new Error("Invalid batch size.");
	}

	private exclusive<T>(work: () => Promise<T>): Promise<T> {
		const result = this.queue.then(work, work);
		this.queue = result.then(() => undefined, () => undefined);
		return result;
	}

	initialize(): Promise<void> {
		return this.exclusive(async () => {
			const replay = await replayTenantEvents(this.pool, this.batchSize);
			this.state = replay.state;
			this.processor = new TenantEventProcessor(new ActiveClientResolver(this.pool), this.state, replay.lastProcessedSno);
		});
	}

	poll(): Promise<void> {
		return this.exclusive(async () => {
			if (!this.processor) throw new Error("Tenant monitoring has not been initialized.");
			while (true) {
				const [rows] = await this.pool.query<RowDataPacket[]>(
					"SELECT * FROM ncb_esp WHERE sno > ? ORDER BY sno ASC LIMIT ?",
					[this.processor.lastProcessedSno, this.batchSize]
				);
				if (!rows.length) return;
				for (const row of rows) {
					const event = row as TenantEvent;
					const result = await this.processor.process(event);
					if (result.kind === "applied") {
						for (const listener of this.listeners) listener(result.clientId, { ...event });
					}
				}
				if (rows.length < this.batchSize) return;
			}
		});
	}

	deactivate(clientId: number): Promise<void> {
		return this.exclusive(async () => { this.state.clearClient(clientId); });
	}

	/**
	 * Insert one reset event per active alert for an authorized client and clear
	 * that client's state. The inserted rows remain in the ordered event stream,
	 * so other sessions observe the reset through normal polling.
	 */
	resetClient(clientId: number): Promise<number> {
		return this.exclusive(async () => {
			if (!this.processor) throw new Error("Tenant monitoring has not been initialized.");
			const alerts = this.state.snapshot(clientId);
			if (alerts.length === 0) return 0;
			const [clients] = await this.pool.execute<RowDataPacket[]>(
				"SELECT client_code FROM clients WHERE id = ?", [clientId]
			);
			const clientCode = clients[0]?.client_code as string | undefined;
			if (!clientCode) throw new Error("The reset client no longer exists.");
			const connection = await this.pool.getConnection();
			try {
				await connection.beginTransaction();
				for (const alert of alerts) {
					await connection.execute(
						`INSERT INTO ncb_esp
						 (room, floor, callType, device_type, card_number, location, tower, placeType,
						  attended, date, time, emp_no, name, designation, client_code)
						 VALUES (?, ?, 'reset', ?, ?, ?, ?, ?, ?, CURDATE(), CURTIME(), ?, ?, ?, ?)`,
						[
							alert.room, alert.floor, alert.device_type, alert.card_number, alert.location,
							alert.tower, alert.placeType, alert.attended, alert.emp_no, alert.name,
							alert.designation, clientCode,
						]
					);
				}
				await connection.commit();
			} catch (error) {
				await connection.rollback();
				throw error;
			} finally {
				connection.release();
			}
			this.state.clearClient(clientId);
			return alerts.length;
		});
	}

	reactivate(clientId: number): Promise<boolean> {
		return this.exclusive(async () => {
			try {
				const replay = await replayReactivatedClient(this.pool, clientId, this.batchSize);
				if (!replay) { this.state.clearClient(clientId); return false; }
				this.state.replaceClient(clientId, replay.state);
				return true;
			} catch (error) {
				this.state.clearClient(clientId);
				throw error;
			}
		});
	}

	waitForIdle(): Promise<void> { return this.queue; }
	isReady(): boolean { return this.processor !== null; }
	/** Clients with active alerts; used only for startup audio recovery. */
	activeClientIds(): number[] { return this.state.activeClientIds(); }
	subscribe(listener: TenantEventListener): () => void {
		this.listeners.add(listener);
		return () => this.listeners.delete(listener);
	}

	/** Callers must independently authorize the requested client before reading. */
	snapshot(clientId: number) { return this.state.snapshot(clientId); }
}
