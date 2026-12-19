import path from "path";
import { audioDir, backendRoot } from "./paths";
import { environment } from "./environment";

function resolveCacheDir(raw: string): string {
	return path.isAbsolute(raw) ? raw : path.resolve(backendRoot, raw);
}

export const ttsConfig = Object.freeze({
	audio: Object.freeze({
		dir: audioDir,
		mp3BitrateKbps: environment.TTS_MP3_BITRATE_KBPS,
		queueConcurrency: environment.AUDIO_QUEUE_CONCURRENCY,
		queueMaxSize: environment.AUDIO_QUEUE_MAX_SIZE,
	}),
	edge: Object.freeze({
		voice: environment.EDGE_TTS_VOICE,
		outputFormat: environment.EDGE_TTS_OUTPUT_FORMAT,
		pitch: environment.EDGE_TTS_PITCH,
		rate: environment.EDGE_TTS_RATE,
		volume: environment.EDGE_TTS_VOLUME,
		timeoutMs: environment.EDGE_TTS_TIMEOUT_MS,
		maxRetries: environment.EDGE_TTS_MAX_RETRIES,
		retryBaseDelayMs: environment.EDGE_TTS_RETRY_BASE_DELAY_MS,
		retryMaxDelayMs: environment.EDGE_TTS_RETRY_MAX_DELAY_MS,
		retryBudgetMs: environment.EDGE_TTS_RETRY_BUDGET_MS,
	}),
	kokoro: Object.freeze({
		enabled: environment.KOKORO_ENABLED,
		prewarm: environment.KOKORO_PREWARM,
		modelId: environment.KOKORO_MODEL_ID,
		dtype: environment.KOKORO_DTYPE,
		device: "cpu" as const,
		voice: environment.KOKORO_VOICE,
		speed: environment.KOKORO_SPEED,
		cacheDir: resolveCacheDir(environment.KOKORO_CACHE_DIR),
		cooldownMs: environment.KOKORO_COOLDOWN_MS,
		failureThreshold: environment.KOKORO_FAILURE_THRESHOLD,
	}),
});
