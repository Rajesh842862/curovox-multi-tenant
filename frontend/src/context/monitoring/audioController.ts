import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import {
	Alert,
	AuthenticatedIdentity,
	ConnectionStatus,
	ServerError,
} from "../../types";
import { frontendEnvironment } from "../../config/environment";
import { alertPlaybackKey } from "./alertState";

const API_URL = frontendEnvironment.serverAppUrl;

export interface AudioControllerOptions {
	identity: AuthenticatedIdentity | null;
	authLoading: boolean;
	monitorClientId: number | null;
	connectionStatus: ConnectionStatus;
	alertsRef: React.MutableRefObject<Alert[]>;
	setServerError: React.Dispatch<React.SetStateAction<ServerError | null>>;
}

export function useAudioController(options: AudioControllerOptions) {
	const { identity, authLoading, monitorClientId, connectionStatus, alertsRef, setServerError } = options;
	const hasIdentity = identity !== null;
	const identityRole = identity?.role;
	const identityClientId = identity?.clientId;
	const [isUnlocked, setIsUnlocked] = useState(false);
	const [isCheckingAudio, setIsCheckingAudio] = useState(false);
	const audioRef = useRef<HTMLAudioElement | null>(null);
	const sirenRef = useRef<HTMLAudioElement | null>(null);
	const readyAudioRef = useRef<HTMLAudioElement | null>(null);
	const unlockPendingRef = useRef(false);
	const audioGenerationRef = useRef(0);
	const isUnlockedRef = useRef(false);
	const currentAudioKeyRef = useRef<string | null>(null);
	const audioFailedKeyRef = useRef<string | null>(null);
	const audioErrorKeyRef = useRef<string | null>(null);
	const audioReadinessTimersRef = useRef<Map<string, ReturnType<typeof setTimeout>>>(new Map());
	const playbackGenerationRef = useRef(0);
	const reportedPlaybackFailureRef = useRef<string | null>(null);
	const autoUnlockAttemptedRef = useRef<string | null>(null);
	const invalidateAudioResources = useCallback((): void => {
		audioGenerationRef.current++;
		playbackGenerationRef.current++;
		unlockPendingRef.current = false;
		isUnlockedRef.current = false;
		autoUnlockAttemptedRef.current = null;
		for (const timer of audioReadinessTimersRef.current.values()) clearTimeout(timer);
		audioReadinessTimersRef.current.clear();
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
	}, []);
	const invalidate = useCallback((): void => {
		invalidateAudioResources();
		setIsCheckingAudio(false);
		setIsUnlocked(false);
	}, [invalidateAudioResources]);

	const clearAudioReadiness = useCallback((alert: Alert): void => {
		const key = alertPlaybackKey(alert);
		const timer = audioReadinessTimersRef.current.get(key);
		if (timer !== undefined) clearTimeout(timer);
		audioReadinessTimersRef.current.delete(key);
	}, []);

	const clearAllAudioReadiness = useCallback((): void => {
		for (const timer of audioReadinessTimersRef.current.values()) clearTimeout(timer);
		audioReadinessTimersRef.current.clear();
	}, []);

	const scheduleAudioReadiness = useCallback((alert: Alert): void => {
		if (alert.audioReady !== false) return;
		const key = alertPlaybackKey(alert);
		if (audioReadinessTimersRef.current.has(key)) return;
		const timer = setTimeout(() => {
			audioReadinessTimersRef.current.delete(key);
			if (!alertsRef.current.some((current) => alertPlaybackKey(current) === key)) return;
			audioErrorKeyRef.current = key;
			setServerError((previous) => previous ?? {
				message: {
					type: "AUDIO_GENERATION_TIMEOUT",
					code: "AUDIO_GENERATION_TIMEOUT",
					message: "Alert audio generation timed out. Please check audio access and try again.",
				},
				time: new Date(),
			});
		}, 30000);
		audioReadinessTimersRef.current.set(key, timer);
	}, [alertsRef, setServerError]);

	const clearMatchingAudioError = useCallback((playbackKey: string): void => {
		if (audioErrorKeyRef.current !== playbackKey) return;
		audioErrorKeyRef.current = null;
		setServerError((previous) => {
			const code = previous?.message.code ?? previous?.message.type ?? "";
			return code.startsWith("AUDIO_") ? null : previous;
		});
	}, [setServerError]);

	const stopCurrentAudio = useCallback((): void => {
		playbackGenerationRef.current++;
		for (const audio of [audioRef.current, sirenRef.current]) {
			if (!audio) continue;
			audio.onended = null;
			audio.onerror = null;
			audio.pause();
			audio.currentTime = 0;
		}
		currentAudioKeyRef.current = null;
		audioFailedKeyRef.current = null;
		reportedPlaybackFailureRef.current = null;
	}, []);

	const playbackContinuationRef = useRef<(alert: Alert) => void>(() => undefined);
	const playAlertSound = useCallback((alert: Alert): void => {
		if (!isUnlockedRef.current || readyAudioRef.current || !alert?.audio) return;
		if (alert.audioReady === false) {
			scheduleAudioReadiness(alert);
			return;
		}

		const url = `${API_URL}${alert.audio}`;
		const playbackKey = alertPlaybackKey(alert);
		stopCurrentAudio();
		currentAudioKeyRef.current = playbackKey;
		const playbackGeneration = playbackGenerationRef.current;

		const reportPlaybackFailure = (error: unknown, operation: "voice" | "siren"): void => {
			if (playbackGeneration !== playbackGenerationRef.current || currentAudioKeyRef.current !== playbackKey) return;
			const errorName = error instanceof DOMException
				? error.name
				: error && typeof error === "object" && "name" in error ? String(error.name) : "UnknownError";
			const errorMessage = error && typeof error === "object" && "message" in error
				? String(error.message).slice(0, 200) : "";
			const failureKey = `${playbackGeneration}:${playbackKey}:${operation}`;
			if (reportedPlaybackFailureRef.current === failureKey) return;
			reportedPlaybackFailureRef.current = failureKey;
			audioErrorKeyRef.current = playbackKey;
			if (operation === "voice") audioFailedKeyRef.current = playbackKey;
			console.warn("Audio playback failure", { operation, name: errorName, message: errorMessage });
			setServerError({
				message: {
					type: "AUDIO_PLAYBACK_FAILED",
					code: "AUDIO_PLAYBACK_FAILED",
					message: operation === "siren"
						? "Emergency audio playback failed. Please check audio access."
						: "Audio playback failed. Please check audio access and try again.",
				},
				time: new Date(),
			});
		};

		const playSiren = (): void => {
			if (playbackGeneration !== playbackGenerationRef.current || currentAudioKeyRef.current !== playbackKey) return;
			if (!sirenRef.current) sirenRef.current = new Audio(`${frontendEnvironment.appBasePath}sirensound.mp3`);
			const siren = sirenRef.current;
			siren.onended = null;
			siren.currentTime = 0;
			siren.onended = () => {
				if (playbackGeneration !== playbackGenerationRef.current ||
					currentAudioKeyRef.current !== playbackKey || !alertsRef.current.length) return;
				playVoice();
			};
			siren.onerror = () => reportPlaybackFailure(
				siren.error ? { name: "MediaError", message: `media error code ${siren.error.code}` } : undefined,
				"siren",
			);
			siren.play().catch((error: unknown) => reportPlaybackFailure(error, "siren"));
		};

		const playVoice = (): void => {
			if (playbackGeneration !== playbackGenerationRef.current || currentAudioKeyRef.current !== playbackKey) return;
			if (!audioRef.current) audioRef.current = new Audio();
			const audio = audioRef.current;
			audio.onended = null;
			audio.onerror = null;
			audio.src = url;
			audio.currentTime = 0;
			audio.onended = () => {
				if (!alertsRef.current.length) return;
				const nextAlert = alertsRef.current[0];
				if (nextAlert.callType?.toLowerCase() === "emergency") playSiren();
				else playbackContinuationRef.current(nextAlert);
			};
			audio.onerror = () => reportPlaybackFailure(
				audio.error ? { name: "MediaError", message: `media error code ${audio.error.code}` } : undefined,
				"voice",
			);
			audio.play().then(() => {
				if (playbackGeneration === playbackGenerationRef.current &&
					currentAudioKeyRef.current === playbackKey &&
					audioFailedKeyRef.current === playbackKey) audioFailedKeyRef.current = null;
				if (playbackGeneration === playbackGenerationRef.current && currentAudioKeyRef.current === playbackKey) {
					clearMatchingAudioError(playbackKey);
				}
			}).catch((error: unknown) => reportPlaybackFailure(error, "voice"));
		};

		playVoice();
	}, [alertsRef, clearMatchingAudioError, scheduleAudioReadiness, setServerError, stopCurrentAudio]);

	useLayoutEffect(() => {
		playbackContinuationRef.current = playAlertSound;
	}, [playAlertSound]);

	const startUnlock = useCallback((checking: boolean): void => {
		const authorizedClient = identityRole === "user" ? identityClientId : monitorClientId;
		if (isUnlockedRef.current || unlockPendingRef.current || !authorizedClient || connectionStatus !== "connected") return;
		const readyAudio = new Audio(`${frontendEnvironment.appBasePath}System Ready.mp3`);
		const generation = audioGenerationRef.current;
		readyAudioRef.current = readyAudio;
		unlockPendingRef.current = true;
		if (checking) setIsCheckingAudio(true);
		readyAudio.onended = () => {
			if (generation !== audioGenerationRef.current) return;
			readyAudioRef.current = null;
			if (alertsRef.current.length > 0) playbackContinuationRef.current(alertsRef.current[0]);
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
	}, [alertsRef, connectionStatus, identityClientId, identityRole, monitorClientId]);

	const enableAudio = useCallback((): void => startUnlock(false), [startUnlock]);
	const clearAudioFailure = useCallback((): void => {
		audioFailedKeyRef.current = null;
	}, []);

	useEffect(() => {
		if (authLoading || !hasIdentity) return;
		const authorizedClient = identityRole === "user" ? identityClientId : monitorClientId;
		if (!authorizedClient || connectionStatus !== "connected" || isUnlocked) return;
		const attemptKey = `${authorizedClient}:${audioGenerationRef.current}`;
		if (autoUnlockAttemptedRef.current === attemptKey) return;
		autoUnlockAttemptedRef.current = attemptKey;
		startUnlock(true);
	}, [authLoading, hasIdentity, identityClientId, identityRole, monitorClientId, connectionStatus, isUnlocked, startUnlock]);

	useEffect(() => {
		if (!hasIdentity || isUnlocked) return;
		const authorizedClient = identityRole === "user" ? identityClientId : monitorClientId;
		if (!authorizedClient || connectionStatus !== "connected") return;
		const retryUnlock = (): void => enableAudio();
		window.addEventListener("pointerdown", retryUnlock);
		window.addEventListener("keydown", retryUnlock);
		return () => {
			window.removeEventListener("pointerdown", retryUnlock);
			window.removeEventListener("keydown", retryUnlock);
		};
	}, [hasIdentity, identityClientId, identityRole, monitorClientId, connectionStatus, isUnlocked, enableAudio]);

	useEffect(() => {
		const authorizedClient = identityRole === "user" ? identityClientId : monitorClientId;
		if (!authLoading && authorizedClient && connectionStatus === "connected") return;
		invalidateAudioResources();
	}, [authLoading, identityClientId, identityRole, monitorClientId, connectionStatus, invalidateAudioResources]);

	useEffect(() => () => invalidateAudioResources(), [invalidateAudioResources]);

	return {
		isUnlocked,
		setIsUnlocked,
		isCheckingAudio,
		audioRef,
		sirenRef,
		isUnlockedRef,
		enableAudio,
		playAlertSound,
		stopCurrentAudio,
		invalidate,
		currentAudioKeyRef,
		clearAudioFailure,
		scheduleAudioReadiness,
		clearAudioReadiness,
		clearAllAudioReadiness,
		audioFailedKeyRef,
		clearMatchingAudioError,
	};
}
