import { AlertData } from "../types";
import { generateAudioFilename } from "./ttsService";

export const isActiveAudioAuthorized = (
	activeAlerts: readonly Pick<AlertData, "room" | "device_type" | "callType" | "placeType">[],
	file: string,
): boolean =>
	activeAlerts.some((alert) =>
		generateAudioFilename(alert.room, alert.device_type, alert.callType, alert.placeType) === file
	);
