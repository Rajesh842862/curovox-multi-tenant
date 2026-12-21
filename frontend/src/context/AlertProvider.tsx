import { useCallback, useEffect, useRef, useState } from "react";
import type { Socket } from "socket.io-client";
import { AlertContext } from "./AlertContext";
import {
	Alert,
	AlertContextValue,
	ConnectionStatus,
	ProcessedReport,
	ReportResponse,
	ServerError,
} from "../types";
import { useSession } from "./SessionContext";
import {
	dispatchSessionEnded,
	isCurrentSessionGeneration,
} from "./sessionLifecycle";
import { apiRequest, ApiError } from "../api/client";
import { useAudioController } from "./monitoring/audioController";
import {
	ALERT_PRIORITY,
	alertPlaybackKey,
	isTerminalAlert,
	mergeAlertEvent,
	mergeAlertSnapshot,
	removeAlertBySource,
} from "./monitoring/alertState";
import { useMonitoringLifecycle } from "./monitoring/useMonitoringLifecycle";

const emptyReportResponse = (): ReportResponse => ({
	success: false,
	data: [],
	counts: {
		total_count: 0,
		calling_count: 0,
		emergency_count: 0,
		code_blue_count: 0,
		cancel_count: 0,
		acknowledged_count: 0,
		reset_count: 0,
		bed_count: 0,
		toilet_count: 0,
	},
});

interface AlertProviderProps {
	children: React.ReactNode;
}

const AlertProvider = ({ children }: AlertProviderProps) => {
	const { identity, authLoading } = useSession();
	const [alerts, setAlerts] = useState<Alert[]>([]);
	const [monitorClientId, setMonitorClientId] = useState<number | null>(null);
	const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>("connecting");
	const [serverError, setServerError] = useState<ServerError | null>(null);
	const [from, setFrom] = useState("");
	const [to, setTo] = useState("");
	const [reportData, setReportData] = useState<ProcessedReport[]>([]);
	const [formError, setFormError] = useState("");
	const [formLoading, setFormLoading] = useState(false);
	const [excelData, setExcelData] = useState<ReportResponse>(emptyReportResponse());

	const socketRef = useRef<Socket | null>(null);
	const alertCounter = useRef(0);
	const alertsRef = useRef<Alert[]>([]);
	const lastSnapshotKeyRef = useRef("");
	const monitorTabIdRef = useRef<string>(
		sessionStorage.getItem("curovox-monitor-tab-id") ?? crypto.randomUUID(),
	);

	const audio = useAudioController({
		identity,
		authLoading,
		monitorClientId,
		connectionStatus,
		alertsRef,
		setServerError,
	});

	useEffect(() => {
		sessionStorage.setItem("curovox-monitor-tab-id", monitorTabIdRef.current);
	}, []);

	useEffect(() => {
		setMonitorClientId(null);
		audio.clearAllAudioReadiness();
		setFrom("");
		setTo("");
		setReportData([]);
		setFormError("");
		setFormLoading(false);
		setExcelData(emptyReportResponse());
		// Audio methods are stable for this lifecycle; adding the aggregate
		// controller object would rerun this identity reset on every render.
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [identity?.clientId, identity?.id, identity?.role]);

	const handleNewAlert = (data: Alert): void => {
		if (isTerminalAlert(data)) {
			audio.clearAudioReadiness(data);
			const updated = removeAlertBySource(alertsRef.current, data);
			alertsRef.current = updated;
			setAlerts(updated);
			if (updated.length > 0) audio.playAlertSound(updated[0]);
			else audio.stopCurrentAudio();
			return;
		}

		const currentAlert = alertsRef.current[0];
		const newPriority = ALERT_PRIORITY[data.callType?.toLowerCase() ?? ""] ?? 99;
		const currentPriority = ALERT_PRIORITY[currentAlert?.callType?.toLowerCase() ?? ""] ?? 99;
		if (newPriority < currentPriority) audio.stopCurrentAudio();
		audio.scheduleAudioReadiness(data);
		const updated = mergeAlertEvent(alertsRef.current, data, alertCounter.current++);
		alertsRef.current = updated;
		setAlerts(updated);
		if (data.audioReady !== false && (newPriority <= currentPriority || updated.length === 1)) {
			audio.playAlertSound(data);
		}
	};

	const handleAudioReady = (data: Alert): void => {
		if (!data) return;
		audio.clearAudioReadiness(data);
		const dataKey = alertPlaybackKey(data);
		const readyAlerts = alertsRef.current.map((alert) =>
			alertPlaybackKey(alert) === dataKey ? { ...alert, audioReady: true } : alert,
		);
		if (!readyAlerts.some((alert) => alertPlaybackKey(alert) === dataKey)) return;
		alertsRef.current = readyAlerts;
		setAlerts(readyAlerts);
		if (!audio.isUnlockedRef.current) return;
		const head = readyAlerts[0];
		if (!head || alertPlaybackKey(head) !== dataKey) return;
		const currentAudio = audio.audioRef.current;
		if (currentAudio && !currentAudio.paused && !currentAudio.ended &&
			audio.audioFailedKeyRef.current !== dataKey) return;
		audio.clearAudioFailure();
		audio.playAlertSound(head);
	};

	const handleExistingAlerts = (data: Alert[]): void => {
		for (const alert of data) {
			if (alert.audioReady === false) audio.scheduleAudioReadiness(alert);
			else audio.clearAudioReadiness(alert);
		}
		setConnectionStatus("connected");
		const merged = mergeAlertSnapshot(data, alertsRef.current, () => alertCounter.current++);
		alertsRef.current = merged.alerts;
		setAlerts(merged.alerts);
		const snapshotChanged = merged.snapshotKey !== lastSnapshotKeyRef.current;
		lastSnapshotKeyRef.current = merged.snapshotKey;

		if (merged.alerts.length === 0) {
			audio.clearAllAudioReadiness();
			audio.clearAudioFailure();
			audio.stopCurrentAudio();
			return;
		}
		if (!audio.isUnlockedRef.current) return;
		const head = merged.alerts[0];
		if (head.audioReady === false) return;
		const currentAudio = audio.audioRef.current;
		const audioPlaying = Boolean(currentAudio && !currentAudio.paused && !currentAudio.ended);
		if (merged.preservedNewer && audioPlaying) return;
		const headKey = alertPlaybackKey(head);
		if (snapshotChanged && audio.currentAudioKeyRef.current !== headKey) {
			audio.playAlertSound(head);
		} else if (audio.audioFailedKeyRef.current === headKey || Boolean(currentAudio?.error)) {
			audio.playAlertSound(head);
		}
	};

	const onSessionEnded = (data: { reason?: string }, sessionGeneration: number): void => {
		if (data.reason !== "manual_logout" && isCurrentSessionGeneration(sessionGeneration)) {
			dispatchSessionEnded({ generation: sessionGeneration, reason: data.reason });
			setServerError({
				message: {
					type: "session-ended",
					message: "Your monitoring session has ended. Please sign in again.",
					error: data.reason,
				},
				time: new Date(),
			});
		} else {
			setServerError(null);
		}
		audio.invalidate();
		alertsRef.current = [];
		setAlerts([]);
		audio.clearAllAudioReadiness();
		lastSnapshotKeyRef.current = "";
		setConnectionStatus("disconnected");
	};

	const onMonitoringUnavailable = (): void => {
		audio.invalidate();
		setMonitorClientId(null);
		alertsRef.current = [];
		setAlerts([]);
		audio.clearAllAudioReadiness();
		lastSnapshotKeyRef.current = "";
		setConnectionStatus("disconnected");
	};

	const onResetAlerts = (): void => {
		audio.stopCurrentAudio();
		alertsRef.current = [];
		setAlerts([]);
		lastSnapshotKeyRef.current = "";
		audio.clearAudioFailure();
	};

	useMonitoringLifecycle({
		authLoading,
		identity,
		monitorClientId,
		tabId: monitorTabIdRef.current,
		socketRef,
		setAlerts: (nextAlerts) => {
			alertsRef.current = nextAlerts;
			setAlerts(nextAlerts);
		},
		setConnectionStatus,
		setServerError,
		clearAudioReadiness: audio.clearAllAudioReadiness,
		handleNewAlert,
		handleAudioReady,
		handleExistingAlerts,
		onSessionEnded,
		onMonitoringUnavailable,
		onResetAlerts,
		onConnect: (currentIdentity, currentClientId, socket) => {
			setConnectionStatus("connecting");
			setServerError(null);
			if (currentIdentity.role === "super_admin" && currentClientId) {
				socket.emit("select-client", currentClientId);
			}
		},
		onTemporaryUnavailable: () => {
			setConnectionStatus("disconnected");
			setServerError({
				message: {
					type: "MONITORING_TEMPORARILY_UNAVAILABLE",
					code: "MONITORING_TEMPORARILY_UNAVAILABLE",
					message: "Monitoring service is temporarily unavailable. Reconnecting...",
				},
				time: new Date(),
			});
		},
	});

	const selectMonitorClient = (clientId: number | null): void => {
		socketRef.current?.disconnect();
		socketRef.current = null;
		audio.invalidate();
		audio.clearAllAudioReadiness();
		alertsRef.current = [];
		lastSnapshotKeyRef.current = "";
		setAlerts([]);
		setConnectionStatus("connecting");
		setMonitorClientId(clientId);
	};

	const resetAlerts = useCallback(async (): Promise<void> => {
		const body = identity?.role === "super_admin" && monitorClientId ? { clientId: monitorClientId } : {};
		try {
			const data = await apiRequest<{ success?: boolean; message?: string }>("/api/reset-alerts", {
				method: "POST",
				headers: { "x-monitor-tab-id": monitorTabIdRef.current },
				body: JSON.stringify(body),
			});
			if (data?.success) {
				audio.stopCurrentAudio();
				alertsRef.current = [];
				setAlerts([]);
				lastSnapshotKeyRef.current = "";
				audio.clearAudioFailure();
				return;
			}
			setServerError({ message: { type: "reset-alerts", message: data?.message ?? "Unable to reset alerts." }, time: new Date() });
		} catch (error) {
			const message = error instanceof ApiError ? error.message : "Unable to reset alerts.";
			setServerError({ message: { type: "reset-alerts", message }, time: new Date() });
		}
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [identity?.role, monitorClientId]);

	const contextValue: AlertContextValue = {
		alerts,
		setAlerts,
		monitorClientId,
		selectMonitorClient,
		isUnlocked: audio.isUnlocked,
		setIsUnlocked: audio.setIsUnlocked,
		isCheckingAudio: audio.isCheckingAudio,
		connectionStatus,
		setConnectionStatus,
		serverError,
		setServerError,
		socketRef: socketRef as React.RefObject<Socket>,
		audioRef: audio.audioRef,
		sirenRef: audio.sirenRef,
		isUnlockedRef: audio.isUnlockedRef,
		alertCounter,
		alertsRef,
		enableAudio: audio.enableAudio,
		resetAlerts,
		from,
		setFrom,
		to,
		setTo,
		reportData,
		setReportData,
		formError,
		setFormError,
		formLoading,
		setFormLoading,
		excelData,
		setExcelData,
	};

	return <AlertContext.Provider value={contextValue}>{children}</AlertContext.Provider>;
};

export default AlertProvider;
