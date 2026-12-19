import { NcbEspData } from "../types";
import { isEndCallType } from "./alertState";

type Event = NcbEspData;
type Source = Pick<Event, "room" | "floor" | "tower" | "location" | "placeType" | "device_type">;
type ApplyResult = "applied" | "duplicate" | "stale";

// JSON tuple encoding avoids separator collisions. Device-type comparison
// retains the original case-insensitive rule; the location fields distinguish
// physically separate sources with otherwise identical room/device labels.
const sourceKey = (event: Source): string => JSON.stringify([
	event.room, event.floor, event.tower, event.location, event.placeType, event.device_type.toLowerCase(),
]);

const duplicateFields: (keyof Event)[] = [
	"floor", "card_number", "location", "tower", "placeType", "attended",
	"date", "time", "emp_no", "name", "designation",
];

const samePayload = (previous: Event, event: Event): boolean =>
	previous.callType.toLowerCase() === event.callType.toLowerCase() &&
	duplicateFields.every((field) => previous[field] === event[field]);

const priority: Record<string, number> = { "code blue": 1, emergency: 2, calling: 3 };

/**
 * Process-local state for already-resolved active clients. Callers must verify
 * tenant activity before applying or reading; this class is not an authorization
 * boundary and deliberately does not publish socket events or audio URLs.
 */
export class TenantAlertState {
	private readonly alerts = new Map<number, Map<string, Event>>();
	private readonly lastSourceSno = new Map<number, Map<string, number>>();

	apply(clientId: number, event: Event): ApplyResult {
		if (!Number.isSafeInteger(clientId) || clientId < 1 || !Number.isSafeInteger(event.sno) || event.sno < 1) {
			throw new Error("Invalid tenant or event identity.");
		}
		const key = sourceKey(event);
		let watermarks = this.lastSourceSno.get(clientId);
		if (!watermarks) { watermarks = new Map(); this.lastSourceSno.set(clientId, watermarks); }
		if ((watermarks.get(key) ?? 0) >= event.sno) return "stale";
		watermarks.set(key, event.sno);
		let active = this.alerts.get(clientId);
		if (!active) { active = new Map(); this.alerts.set(clientId, active); }
		const previous = active.get(key);
		if (!isEndCallType(event.callType) && previous && samePayload(previous, event)) return "duplicate";
		if (isEndCallType(event.callType)) active.delete(key);
		else active.set(key, { ...event });
		return "applied";
	}

	snapshot(clientId: number): (NcbEspData & { client_code?: string | null })[] {
		return [...(this.alerts.get(clientId)?.values() ?? [])].map((event) => ({ ...event }))
			.sort((a, b) => (priority[a.callType.toLowerCase()] ?? 99) - (priority[b.callType.toLowerCase()] ?? 99) ||
				a.room.localeCompare(b.room) || b.sno - a.sno);
	}

	replaceClient(clientId: number, source: TenantAlertState): void {
		const alerts = source.alerts.get(clientId);
		const watermarks = source.lastSourceSno.get(clientId);
		if (alerts) this.alerts.set(clientId, new Map([...alerts].map(([key, event]) => [key, { ...event }])));
		else this.alerts.delete(clientId);
		if (watermarks) this.lastSourceSno.set(clientId, new Map(watermarks));
		else this.lastSourceSno.delete(clientId);
	}

	clearClient(clientId: number): void {
		this.alerts.delete(clientId);
		this.lastSourceSno.delete(clientId);
	}

	/** Client ids that currently have at least one active alert. */
	activeClientIds(): number[] {
		return [...this.alerts.keys()];
	}

	clear(): void {
		this.alerts.clear();
		this.lastSourceSno.clear();
	}
}
