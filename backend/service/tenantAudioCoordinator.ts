import { AudioRepairScheduler, AudioTaskQueue, EnqueueResult } from "./audioQueue";
import { isEndCallType } from "./alertState";
import generate, { audioFileIsReady, generateAudioFilename } from "./ttsService";
import { AlertData, NcbEspData, ServerErrorPayload } from "../types";
import { TenantMonitoringEngine } from "./tenantMonitoringEngine";

export type TenantAudioContext = Pick<AlertData, "room" | "callType" | "device_type" | "placeType">;

export interface TenantAudioNotifications {
	notifyAudioReady(clientId: number, alert: NcbEspData & { client_code?: string | null }): void;
	notifyAudioError(clientId: number, message: ServerErrorPayload): void;
}

export interface TenantAudioCoordinatorOptions {
	engine: TenantMonitoringEngine;
	monitoring: TenantAudioNotifications;
	audioQueue: AudioTaskQueue;
	repairScheduler: AudioRepairScheduler;
	reportFailure(error: Error, alert?: TenantAudioContext, clientId?: number): void;
	reportDrop(key: string, alert?: TenantAudioContext, clientId?: number): void;
}

/**
 * Owns only tenant-scoped TTS work. Alert state, Socket.IO authorization and
 * the legacy global pipeline remain outside this coordinator.
 */
export function createTenantAudioCoordinator(options: TenantAudioCoordinatorOptions) {
	const keyForAlert = (alert: TenantAudioContext): string => {
		return generateAudioFilename(alert.room, alert.device_type, alert.callType, alert.placeType);
	};

	const findActiveAlert = (clientId: number, key: string): (NcbEspData & { client_code?: string | null }) | undefined =>
		options.engine.snapshot(clientId).find((alert) => keyForAlert(alert) === key);

	const scheduleRepair = (clientId: number, key: string): void => {
		const queueKey = `${clientId}:${key}`;
		options.repairScheduler.schedule(queueKey, () => {
			const activeAlert = findActiveAlert(clientId, key);
			if (!activeAlert) return "drop";

			const result = enqueueTask(clientId, activeAlert);
			return result === "full" ? "retry" : "accepted";
		});
	};

	const enqueueTask = (clientId: number, alert: TenantAudioContext): EnqueueResult => {
		if (isEndCallType(alert.callType)) return "duplicate";
		const key = keyForAlert(alert);
		const queueKey = `${clientId}:${key}`;

		return options.audioQueue.enqueue(queueKey, async () => {
			const activeAlert = findActiveAlert(clientId, key);
			if (!activeAlert) return;

			const ready = await audioFileIsReady(
				activeAlert.room,
				activeAlert.device_type,
				activeAlert.callType,
				activeAlert.placeType,
			);
			if (ready) {
				options.monitoring.notifyAudioReady(clientId, activeAlert);
				return;
			}

			await generate(activeAlert.room, activeAlert.callType, activeAlert.device_type, activeAlert.placeType);
			const stillActive = findActiveAlert(clientId, key);
			if (stillActive) options.monitoring.notifyAudioReady(clientId, stillActive);
		}, (error) => {
			options.reportFailure(error, alert, clientId);
			scheduleRepair(clientId, key);
		});
	};

	const enqueue = (clientId: number, alert: TenantAudioContext): void => {
		if (isEndCallType(alert.callType)) return;
		const key = keyForAlert(alert);
		const queueKey = `${clientId}:${key}`;
		const result = enqueueTask(clientId, alert);
		if (result === "full") {
			options.reportDrop(queueKey, alert, clientId);
			scheduleRepair(clientId, key);
		}
	};

	return {
		enqueue,
		recover(clientId?: number): void {
			const clientIds = clientId === undefined ? options.engine.activeClientIds() : [clientId];
			for (const id of clientIds) {
				for (const alert of options.engine.snapshot(id)) enqueue(id, alert);
			}
		},
		dispose(): void {
			options.repairScheduler.dispose();
		},
	};
}
