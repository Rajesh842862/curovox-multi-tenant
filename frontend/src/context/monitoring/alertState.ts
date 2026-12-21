import { Alert } from "../../types";

export const ALERT_PRIORITY: Record<string, number> = {
	"code blue": 1,
	emergency: 2,
	calling: 3,
};

export const alertSourceKey = (alert: Alert): string =>
	JSON.stringify([
		alert.room,
		alert.floor,
		alert.tower,
		alert.location,
		alert.placeType,
		alert.device_type.toLowerCase(),
	]);

export const alertPlaybackKey = (alert: Alert): string =>
	`${alert.sno}::${alertSourceKey(alert)}::${(alert.callType || "").toLowerCase()}`;

const priorityOf = (alert: Alert | undefined): number =>
	ALERT_PRIORITY[alert?.callType?.toLowerCase() ?? ""] ?? 99;

export const sortAlerts = (alerts: Alert[]): Alert[] =>
	[...alerts].sort((a, b) => {
		const priorityDifference = priorityOf(a) - priorityOf(b);
		if (priorityDifference !== 0) return priorityDifference;
		if (a.room === b.room) return (b.order ?? 0) - (a.order ?? 0);
		return b.sno - a.sno;
	});

const sortSnapshotAlerts = (alerts: Alert[]): Alert[] =>
	[...alerts].sort((a, b) => priorityOf(a) - priorityOf(b) || b.sno - a.sno);

export const mergeAlertEvent = (
	previous: Alert[],
	incoming: Alert,
	order: number,
): Alert[] => {
	const data = { ...incoming, order };
	const filtered = previous.filter((alert) => alertSourceKey(alert) !== alertSourceKey(data));
	return sortAlerts([...filtered, data]);
};

export const removeAlertBySource = (previous: Alert[], incoming: Alert): Alert[] =>
	previous.filter((alert) => alertSourceKey(alert) !== alertSourceKey(incoming));

export interface SnapshotMergeResult {
	alerts: Alert[];
	preservedNewer: boolean;
	snapshotKey: string;
}

export const mergeAlertSnapshot = (
	snapshot: Alert[],
	current: Alert[],
	nextOrder: () => number,
): SnapshotMergeResult => {
	const maxSnapshotSno = snapshot.reduce((max, alert) => Math.max(max, Number(alert.sno) || 0), 0);
	const mergedBySource = new Map<string, Alert>();

	for (const alert of snapshot) mergedBySource.set(alertSourceKey(alert), alert);

	let preservedNewer = false;
	if (snapshot.length > 0) {
		for (const alert of current) {
			if (Number(alert.sno) <= maxSnapshotSno) continue;
			const source = alertSourceKey(alert);
			const snapshotAlert = mergedBySource.get(source);
			if (!snapshotAlert || Number(alert.sno) > Number(snapshotAlert.sno)) {
				mergedBySource.set(source, alert);
				preservedNewer = true;
			}
		}
	}

	const alerts = sortSnapshotAlerts([...mergedBySource.values()].map((alert) => ({
		...alert,
		order: nextOrder(),
	})));

	return {
		alerts,
		preservedNewer,
		snapshotKey: alerts.map(alertPlaybackKey).join("|"),
	};
};

export const isTerminalAlert = (alert: Alert): boolean => {
	const callType = alert.callType?.toLowerCase();
	return callType === "cancel" || callType === "acknowledged" || callType === "reset";
};
