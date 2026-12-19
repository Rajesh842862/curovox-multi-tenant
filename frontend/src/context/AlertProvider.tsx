import { useCallback, useEffect, useRef, useState } from "react";
import { io,} from "socket.io-client";
import type { Socket } from "socket.io-client";
import { AlertContext } from "./AlertContext";
import { Alert, AlertContextValue, ConnectionStatus, ProcessedReport, ReportResponse, ServerError } from "../types";
import { useSession } from "./SessionContext";
import {
	dispatchSessionEnded,
	getSessionGeneration,
	isCurrentSessionGeneration,
} from "./sessionLifecycle";
import { frontendEnvironment } from "../config/environment";

const API_URL = frontendEnvironment.serverAppUrl;
const SOCKET_PATH = frontendEnvironment.socketPath;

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
	const [isUnlocked, setIsUnlocked] = useState(false);
	const [isCheckingAudio, setIsCheckingAudio] = useState(false);
	const [alerts, setAlerts] = useState<Alert[]>([]);
	const [monitorClientId, setMonitorClientId] = useState<number | null>(null);
	const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>("connecting");
	const [serverError, setServerError] = useState<ServerError | null>(null);
	const socketRef = useRef<Socket | null>(null);
	const audioRef = useRef<HTMLAudioElement | null>(null);
	const sirenRef = useRef<HTMLAudioElement | null>(null);
	const readyAudioRef = useRef<HTMLAudioElement | null>(null);
	const unlockPendingRef = useRef(false);
	const audioGenerationRef = useRef(0);
	const isUnlockedRef = useRef<boolean>(false);
	const alertCounter = useRef<number>(0);
	const alertsRef = useRef<Alert[]>([]);
	const lastSnapshotKeyRef = useRef<string>("");
	const currentAudioKeyRef = useRef<string | null>(null);
	const audioFailedKeyRef = useRef<string | null>(null);
	const monitorGenerationRef = useRef(0);
	const autoUnlockAttemptedRef = useRef<string | null>(null);

	useEffect(() => {
		// A selected client is scoped to the current authenticated identity.
		setMonitorClientId(null);
		autoUnlockAttemptedRef.current = null;
		// Never carry a previous identity's monitoring error into a new login.
		setServerError(null);
		setFrom("");
		setTo("");
		setReportData([]);
		setFormError("");
		setFormLoading(false);
		setExcelData(emptyReportResponse());
	}, [identity?.clientId, identity?.id, identity?.role]);

	const [from, setFrom] = useState("");
	const [to, setTo] = useState("");
	const [reportData, setReportData] = useState<ProcessedReport[]>([]);
	const [formError, setFormError] = useState("");
	const [formLoading, setFormLoading] = useState(false);
	const [excelData, setExcelData] = useState<ReportResponse>({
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

	const priorityMap: Record<string, number> = {
		"code blue": 1,
		emergency: 2,
		calling: 3,
	};

	const alertSourceKey = (alert: Alert): string =>
		JSON.stringify([alert.room, alert.floor, alert.tower, alert.location, alert.placeType, alert.device_type.toLowerCase()]);

	const alertPlaybackKey = (alert: Alert): string =>
		`${alert.sno}::${alertSourceKey(alert)}::${(alert.callType || "").toLowerCase()}`;

	const startUnlock = (checking: boolean): void => {
		const authorizedClient = identity?.role === "user" ? identity.clientId : monitorClientId;
		// Unlocking is allowed only after authentication, authorization, and a
		// live tenant-scoped connection. The provider remains mounted across
		// report navigation, so the same audio controller continues to serve
		// Live Monitor, Dashboard, and report surfaces.
		if (isUnlockedRef.current || unlockPendingRef.current ||
			!authorizedClient || connectionStatus !== "connected") return;

		const readyAudio = new Audio(`${frontendEnvironment.appBasePath}System Ready.mp3`);
		const generation = audioGenerationRef.current;
		readyAudioRef.current = readyAudio;
		unlockPendingRef.current = true;
		if (checking) setIsCheckingAudio(true);

		readyAudio.onended = () => {
			if (generation !== audioGenerationRef.current) return;
			readyAudioRef.current = null;
			const currentAlerts = alertsRef.current;

			if (currentAlerts.length > 0) {
				playAlertSound(currentAlerts[0]);
			}
		};

		readyAudio.play().then(() => {
			if (generation !== audioGenerationRef.current) {
				readyAudio.pause();
				return;
			}
			unlockPendingRef.current = false;
			isUnlockedRef.current = true;
			setIsCheckingAudio(false);
			setIsUnlocked(true);
		}).catch(() => {
			if (generation !== audioGenerationRef.current) return;
			readyAudioRef.current = null;
			unlockPendingRef.current = false;
			isUnlockedRef.current = false;
			setIsCheckingAudio(false);
			setIsUnlocked(false);
		});
	};

	const enableAudio = (): void => startUnlock(false);

	// Try playback automatically when entering or re-entering an authorized
	// authenticated surface. The unlocked state is set only after play()
	// succeeds; if the browser blocks playback, the original Audio Locked
	// fallback remains available on Live Monitor.
	useEffect(() => {
		if (authLoading || !identity) return;
		const authorizedClient = identity.role === "user" ? identity.clientId : monitorClientId;
		if (!authorizedClient || connectionStatus !== "connected" || isUnlocked) return;

		const attemptKey = `${authorizedClient}:${audioGenerationRef.current}`;
		if (autoUnlockAttemptedRef.current === attemptKey) return;

		autoUnlockAttemptedRef.current = attemptKey;
		startUnlock(true);
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [authLoading, identity, monitorClientId, connectionStatus, isUnlocked]);

	// While locked, a genuine interaction on any authenticated monitoring
	// surface may satisfy the browser's autoplay policy.
	useEffect(() => {
		if (!identity || isUnlocked) return;
		const authorizedClient = identity.role === "user" ? identity.clientId : monitorClientId;
		if (!authorizedClient || connectionStatus !== "connected") return;

		const retryUnlock = (): void => enableAudio();
		window.addEventListener("pointerdown", retryUnlock);
		window.addEventListener("keydown", retryUnlock);
		return () => {
			window.removeEventListener("pointerdown", retryUnlock);
			window.removeEventListener("keydown", retryUnlock);
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [identity, monitorClientId, connectionStatus, isUnlocked]);

	useEffect(() => {
		const authorizedClient = identity?.role === "user" ? identity.clientId : monitorClientId;
		if (authorizedClient && connectionStatus === "connected") return;
		// Invalidate asynchronous playback callbacks whenever authorization or
		// the monitor lifecycle ends, including logout, scope changes, and
		// disconnect. Normal route navigation intentionally does not enter this
		// branch, preserving the active audio controller and alert queue.
		audioGenerationRef.current++;
		unlockPendingRef.current = false;
		isUnlockedRef.current = false;
		setIsCheckingAudio(false);
		autoUnlockAttemptedRef.current = null;
		setIsUnlocked(false);
		for (const audio of [readyAudioRef.current, audioRef.current, sirenRef.current]) {
			if (!audio) continue;
			audio.onended = null;
			audio.onerror = null;
			audio.pause();
			audio.currentTime = 0;
		}
		readyAudioRef.current = null;
		currentAudioKeyRef.current = null;
		audioFailedKeyRef.current = null;
	}, [identity?.id, identity?.role, identity?.clientId, monitorClientId, connectionStatus]);

	const stopCurrentAudio = (): void => {
		if (audioRef.current) {
			audioRef.current.onended = null;
			audioRef.current.onerror = null;
			audioRef.current.pause();
			audioRef.current.currentTime = 0;
		}

		if (sirenRef.current) {
			sirenRef.current.onended = null;
			sirenRef.current.pause();
			sirenRef.current.currentTime = 0;
		}

		currentAudioKeyRef.current = null;
		audioFailedKeyRef.current = null;
	};

	const selectMonitorClient = (clientId: number | null): void => {
		// Invalidate old callbacks synchronously, before React changes scope.
		monitorGenerationRef.current++;
		audioGenerationRef.current++;
		socketRef.current?.removeAllListeners();
		socketRef.current?.disconnect();
		socketRef.current = null;
		readyAudioRef.current?.pause();
		readyAudioRef.current = null;
		unlockPendingRef.current = false;
		isUnlockedRef.current = false;
		setIsUnlocked(false);
		stopCurrentAudio();
		alertsRef.current = [];
		lastSnapshotKeyRef.current = "";
		setAlerts([]);
		setConnectionStatus("connecting");
		setMonitorClientId(clientId);
	};

	const resetAlerts = useCallback(async (): Promise<void> => {
		const csrf = document.cookie.split("; ").find((part) => part.startsWith("curovox_csrf="))
			?.slice("curovox_csrf=".length);
		const body = identity?.role === "super_admin" && monitorClientId ? { clientId: monitorClientId } : {};
		try {
			const res = await fetch(`${API_URL}/api/reset-alerts`, {
				method: "POST",
				credentials: "include",
				headers: {
					"Content-Type": "application/json",
					...(csrf ? { "x-csrf-token": decodeURIComponent(csrf) } : {}),
				},
				body: JSON.stringify(body),
			});
			const data = await res.json().catch(() => null) as { success?: boolean; message?: string } | null;

			if (res.ok && data?.success) {
				stopCurrentAudio();
				setAlerts([]);
				alertsRef.current = [];
				lastSnapshotKeyRef.current = "";
				audioFailedKeyRef.current = null;
				return;
			}

			setServerError({
				message: { type: "reset-alerts", message: data?.message ?? "Unable to reset alerts." },
				time: new Date(),
			});
		} catch (err) {
			console.error("Reset alerts failed:", err);
			setServerError({
				message: { type: "reset-alerts", message: "Unable to reset alerts." },
				time: new Date(),
			});
		}
	}, [identity?.role, monitorClientId]);

	const playAlertSound = (alert: Alert): void => {
		if (!isUnlockedRef.current || readyAudioRef.current || !alert || !alert.audio) return;

		const url = `${API_URL}${alert.audio}`;
		const playbackKey = alertPlaybackKey(alert);

		stopCurrentAudio();
		currentAudioKeyRef.current = playbackKey;

		const markAudioFailure = (): void => {
			if (currentAudioKeyRef.current === playbackKey) {
				audioFailedKeyRef.current = playbackKey;
				setServerError({
					message: {
						type: "AUDIO_PLAYBACK_FAILED",
						code: "AUDIO_PLAYBACK_FAILED",
						message: "Audio playback failed. Please check audio access and try again.",
					},
					time: new Date(),
				});
			}
		};

		const playVoice = () => {
			if (!audioRef.current) {
				audioRef.current = new Audio();
			}

			const audio = audioRef.current;

			audio.onended = null;
			audio.onerror = null;
			audio.src = url;
			audio.currentTime = 0;
			audio.onended = () => {
				if (!alertsRef.current.length) return;

				const nextAlert = alertsRef.current[0];

				if (nextAlert.callType?.toLowerCase() === "emergency") {
					playSiren();
					return;
				}

				playAlertSound(nextAlert);
			};
			// A restored alert's MP3 may still be generating in the background.
			// Record the failure; `alert-audio-ready` will retry this same alert.
			audio.onerror = markAudioFailure;
			audio
				.play()
				.then(() => {
					if (audioFailedKeyRef.current === playbackKey) {
						audioFailedKeyRef.current = null;
					}
				})
				.catch(markAudioFailure);
		};

		const playSiren = () => {
			if (!sirenRef.current) {
				sirenRef.current = new Audio(`${frontendEnvironment.appBasePath}sirensound.mp3`);
			}

			const siren = sirenRef.current;

			siren.onended = null;
			siren.currentTime = 0;

			siren.onended = () => {
				if (!alertsRef.current.length) return;
				playVoice();
			};

			siren.play().catch(() => {
				setServerError({
					message: {
						type: "AUDIO_PLAYBACK_FAILED",
						code: "AUDIO_PLAYBACK_FAILED",
						message: "Emergency audio playback failed. Please check audio access.",
					},
					time: new Date(),
				});
			});
		};

		playVoice();
	};

	const handleNewAlert = (data: Alert): void => {
		const callType = data.callType?.toLowerCase();

		if (callType === "cancel" || callType === "acknowledged" || callType === "reset") {
			setAlerts((prev) => {
				const updated = prev.filter((alert) => alertSourceKey(alert) !== alertSourceKey(data));

				alertsRef.current = updated;

				if (updated.length > 0) {
					playAlertSound(updated[0]);
				} else {
					stopCurrentAudio();
				}

				return updated;
			});

			return;
		}

		data.order = alertCounter.current++;
		const newPriority = priorityMap[data.callType?.toLowerCase()] || 99;

		const currentAlert = alertsRef.current[0];

		const currentPriority = priorityMap[currentAlert?.callType?.toLowerCase()] || 99;

		if (newPriority < currentPriority) {
			stopCurrentAudio();
		}

		setAlerts((prev) => {
			const filtered = prev.filter((alert) => alertSourceKey(alert) !== alertSourceKey(data));

			const updated = [...filtered, data];

			updated.sort((a, b) => {
				const pa = priorityMap[a.callType?.toLowerCase()] || 99;
				const pb = priorityMap[b.callType?.toLowerCase()] || 99;

				if (pa !== pb) return pa - pb;

				if (a.room === b.room) {
					return (b.order ?? 0) - (a.order ?? 0);
				}

				return b.sno - a.sno;
			});
			alertsRef.current = updated;

			if (newPriority <= currentPriority || alertsRef.current.length === 1) {
				playAlertSound(data);
			}
			return updated;
		});
	};

	const handleAudioReady = (data: Alert): void => {
		if (!isUnlockedRef.current || !data) return;

		const head = alertsRef.current[0];

		if (!head) return;

		const headKey = alertPlaybackKey(head);

		// Only the alert at the head of the audio queue matters. If it finishes
		// generating later, retry it; do not interrupt audio that is already playing.
		if (headKey !== alertPlaybackKey(data)) return;

		const audio = audioRef.current;
		const isPlaying = Boolean(audio && !audio.paused && !audio.ended);

		if (isPlaying && audioFailedKeyRef.current !== headKey) return;

		audioFailedKeyRef.current = null;
		playAlertSound(head);
	};

	useEffect(() => {
		if (authLoading || !identity || (identity.role === "super_admin" && !monitorClientId)) {
			socketRef.current?.disconnect();
			socketRef.current = null;
			alertsRef.current = [];
			lastSnapshotKeyRef.current = "";
			setAlerts([]);
			setConnectionStatus("connecting");
			return;
		}

		const generationRef = monitorGenerationRef;
		const generation = ++generationRef.current;
		const sessionGeneration = getSessionGeneration();
		socketRef.current = io(`${window.location.origin}/monitor`, {
			path: SOCKET_PATH,
			transports: ["polling", "websocket"],
			withCredentials: true,
		});

		const socket = socketRef.current;

		socket.on("new-alert", (data: Alert) => {
			if (generation === monitorGenerationRef.current) handleNewAlert({ ...data, audio: data.audio ?? "" });
		});
		socket.on("alert-audio-ready", (data: Alert) => {
			if (generation === monitorGenerationRef.current) handleAudioReady(data);
		});

		socket.on("existing-alerts", (data: Alert[]) => {
			if (generation !== monitorGenerationRef.current) return;
			if (!Array.isArray(data)) return;
			data = data.map((alert) => ({ ...alert, audio: alert.audio ?? "" }));
			setConnectionStatus("connected");

			const maxSnapshotSno = data.reduce(
				(max, alert) => Math.max(max, Number(alert.sno) || 0),
				0
			);
			const mergedBySource = new Map<string, Alert>();

			for (const alert of data) {
				mergedBySource.set(alertSourceKey(alert), alert);
			}

			// Socket.IO preserves event order, but preserve a genuinely newer live
			// alert if it is already in memory when a non-empty snapshot arrives.
			// An empty snapshot is authoritative and clears stale client state.
			let preservedNewer = false;

			if (data.length > 0) {
				for (const alert of alertsRef.current) {
					if (Number(alert.sno) <= maxSnapshotSno) continue;

					const source = alertSourceKey(alert);
					const snapshotAlert = mergedBySource.get(source);

					if (!snapshotAlert || Number(alert.sno) > Number(snapshotAlert.sno)) {
						mergedBySource.set(source, alert);
						preservedNewer = true;
					}
				}
			}

			const sorted = [...mergedBySource.values()].map((alert) => ({
				...alert,
				order: alertCounter.current++,
			}));

			sorted.sort((a, b) => {
				const pa = priorityMap[a.callType?.toLowerCase()] || 99;
				const pb = priorityMap[b.callType?.toLowerCase()] || 99;

				if (pa !== pb) return pa - pb;

				return b.sno - a.sno;
			});

			alertsRef.current = sorted;
			setAlerts(sorted);

			const snapshotKey = sorted.map(alertPlaybackKey).join("|");
			const snapshotChanged = snapshotKey !== lastSnapshotKeyRef.current;

			lastSnapshotKeyRef.current = snapshotKey;

			if (sorted.length === 0) {
				audioFailedKeyRef.current = null;
				stopCurrentAudio();
				return;
			}

			if (!isUnlockedRef.current) return;

			const headKey = alertPlaybackKey(sorted[0]);
			const audio = audioRef.current;
			const audioPlaying = Boolean(audio && !audio.paused && !audio.ended);

			// A newer live event is already in memory and may already be playing.
			// Do not let an older snapshot interrupt it.
			if (preservedNewer && audioPlaying) return;

			// Do not restart audio for a repeated snapshot or for the alert that is
			// already playing. This also prevents duplicate playback on reconnect.
			if (snapshotChanged && currentAudioKeyRef.current !== headKey) {
				playAlertSound(sorted[0]);
			} else {
				const audio = audioRef.current;
				const hadFailure = audioFailedKeyRef.current === headKey;
				const hasError = Boolean(audio && audio.error);

				// If playback previously failed for this alert (e.g. during a
				// backend outage) or the audio element is in an error state,
				// retry playback instead of assuming the alert is still playing.
				// `!audio.paused && !audio.ended` alone is not reliable: a
				// rejected play() does not change the paused attribute.
				if (hadFailure || hasError) {
					playAlertSound(sorted[0]);
				}
			}
		});

		socket.on("connect", () => {
			if (generation !== monitorGenerationRef.current) return;
			setConnectionStatus("connecting");
			setServerError(null);
			if (identity.role === "super_admin" && monitorClientId) socket.emit("select-client", monitorClientId);
		});

		socket.on("disconnect", () => {
			if (generation !== monitorGenerationRef.current) return;
			alertsRef.current = [];
			setAlerts([]);
			lastSnapshotKeyRef.current = "";
			setConnectionStatus("disconnected");
		});

		socket.on("connect_error", () => {
			if (generation !== monitorGenerationRef.current) return;
			setConnectionStatus("disconnected");
			setServerError({
				message: {
					type: "MONITORING_CONNECTION_FAILED",
					code: "MONITORING_CONNECTION_FAILED",
					message: "Monitoring connection unavailable. Retrying...",
				},
				time: new Date(),
			});
		});

		socket.on("session-ended", (data: { reason?: string }) => {
			if (generation !== monitorGenerationRef.current || !isCurrentSessionGeneration(sessionGeneration)) return;
			if (data.reason === "manual_logout") {
				// Normal logout intentionally revokes this socket. It is an
				// expected teardown of the previous session, not an expiry of
				// the next session that may be established immediately after it.
				stopCurrentAudio();
				readyAudioRef.current?.pause();
				readyAudioRef.current = null;
				isUnlockedRef.current = false;
				unlockPendingRef.current = false;
				setIsUnlocked(false);
				setIsCheckingAudio(false);
				setAlerts([]);
				alertsRef.current = [];
				lastSnapshotKeyRef.current = "";
				audioFailedKeyRef.current = null;
				setServerError(null);
				setConnectionStatus("disconnected");
				return;
			}
			dispatchSessionEnded({ generation: sessionGeneration, reason: data.reason });
			stopCurrentAudio();
			readyAudioRef.current?.pause();
			readyAudioRef.current = null;
			isUnlockedRef.current = false;
			unlockPendingRef.current = false;
			setIsUnlocked(false);
			setIsCheckingAudio(false);
			setAlerts([]);
			alertsRef.current = [];
			lastSnapshotKeyRef.current = "";
			audioFailedKeyRef.current = null;
			setServerError({
				message: {
					type: "session-ended",
					message: "Your monitoring session has ended. Please sign in again.",
					error: data.reason,
				},
				time: new Date(),
			});
			setConnectionStatus("disconnected");
		});
		socket.on("monitoring-unavailable", () => {
			if (generation !== monitorGenerationRef.current) return;
			stopCurrentAudio();
			readyAudioRef.current?.pause();
			readyAudioRef.current = null;
			isUnlockedRef.current = false;
			unlockPendingRef.current = false;
			setIsUnlocked(false);
			setIsCheckingAudio(false);
			// A revoked or deactivated selection is no longer authorized.
			setMonitorClientId(null);
			setAlerts([]);
			alertsRef.current = [];
			lastSnapshotKeyRef.current = "";
			setConnectionStatus("disconnected");
		});

		socket.on("server-error", (data: { message: ServerError["message"]; time: string }) => {
			if (generation !== monitorGenerationRef.current) return;
			setServerError({
				message: data.message,
				time: new Date(data.time),
			});

			setTimeout(() => setServerError(null), 6000);
		});

		socket.on("reset-alerts", () => {
			if (generation !== monitorGenerationRef.current) return;
			stopCurrentAudio();
			setAlerts([]);
			alertsRef.current = [];
			lastSnapshotKeyRef.current = "";
			audioFailedKeyRef.current = null;
		});

		return () => {
			generationRef.current++;
			alertsRef.current = [];
			lastSnapshotKeyRef.current = "";
			setAlerts([]);
			socket.off("new-alert");
			socket.off("alert-audio-ready");
			socket.off("existing-alerts");
			socket.off("reset-alerts");
			socket.off("connect");
			socket.off("disconnect");
			socket.off("connect_error");
			socket.off("session-ended");
			socket.off("monitoring-unavailable");
			socket.off("server-error");
			socket.disconnect();
		};
		// eslint-disable-next-line react-hooks/exhaustive-deps
	}, [authLoading, identity?.id, identity?.role, monitorClientId]);

	const contextValue: AlertContextValue = {
		alerts,
		setAlerts,
		monitorClientId,
		selectMonitorClient,
		isUnlocked,
		setIsUnlocked,
		isCheckingAudio,
		connectionStatus,
		setConnectionStatus,
		serverError,
		setServerError,
		socketRef: socketRef as React.RefObject<Socket>,
		audioRef,
		sirenRef,
		isUnlockedRef,
		alertCounter,
		alertsRef,
		enableAudio,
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

	return (
		<AlertContext.Provider value={contextValue}>
			{children}
		</AlertContext.Provider>
	);
};

export default AlertProvider;
