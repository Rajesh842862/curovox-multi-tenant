import { ActiveClientResolver } from "../clients/activeClientResolver";
import { NcbEspData } from "../types";
import { TenantAlertState } from "./tenantAlertState";

export type TenantEvent = NcbEspData & { client_code: string | null };
export type ProcessResult =
	| { kind: "excluded" | "already_processed" }
	| { kind: "applied" | "duplicate" | "stale"; clientId: number };

/**
 * Ordered event processing foundation. The caller serializes this with replay
 * and reset operations; it must not publish events before authorization.
 */
export class TenantEventProcessor {
	private cursor: number;

	constructor(private readonly clients: ActiveClientResolver, private readonly state: TenantAlertState, initialCursor = 0) {
		if (!Number.isSafeInteger(initialCursor) || initialCursor < 0) throw new Error("Invalid initial cursor.");
		this.cursor = initialCursor;
	}

  get lastProcessedSno(): number { return this.cursor; }

  async process(event: TenantEvent): Promise<ProcessResult> {
    const clients = await this.clients.resolveMany([event.client_code]);
    return this.applyResolved(event, clients.get(event.client_code ?? "") ?? null);
  }

  async processBatch(events: readonly TenantEvent[]): Promise<ProcessResult[]> {
    const clients = await this.clients.resolveMany(events.map((event) => event.client_code));
    return events.map((event) =>
      this.applyResolved(event, clients.get(event.client_code ?? "") ?? null)
    );
  }

  private applyResolved(event: TenantEvent, client: Awaited<ReturnType<ActiveClientResolver["resolve"]>>): ProcessResult {
    if (!Number.isSafeInteger(event.sno) || event.sno < 1) throw new Error("Invalid event sequence.");
    if (event.sno <= this.cursor) return { kind: "already_processed" };
    if (!client) {
      this.cursor = event.sno;
      return { kind: "excluded" };
		}
		const kind = this.state.apply(client.id, event);
		this.cursor = event.sno;
		return { kind, clientId: client.id };
	}
}
