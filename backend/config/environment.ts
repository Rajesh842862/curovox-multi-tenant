import dotenv from "dotenv";
import { z } from "zod";

dotenv.config({ quiet: true });

const booleanFromEnv = (defaultValue: boolean) =>
	z.string().optional().transform((value, context) => {
		if (value === undefined || value.trim() === "") return defaultValue;
		const normalized = value.trim().toLowerCase();
		if (["true", "1", "yes", "on"].includes(normalized)) return true;
		if (["false", "0", "no", "off"].includes(normalized)) return false;
		context.addIssue({ code: "custom", message: "must be true or false" });
		return z.NEVER;
	});

const boundedInteger = (defaultValue: number, minimum: number, maximum: number) =>
	z.coerce.number().int().min(minimum).max(maximum).default(defaultValue);

const url = z.string().trim().url().refine((value) => /^https?:\/\//i.test(value), {
	message: "must use http or https",
});

const environmentSchema = z.object({
	NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
	DB_HOST: z.string().trim().min(1),
	DB_PORT: boundedInteger(3306, 1, 65535),
	DB_USER: z.string().trim().min(1),
	DB_PASS: z.string().default(""),
	DB_NAME: z.string().trim().min(1),
	FRONTEND_URL: url,
	PORT: boundedInteger(5000, 1, 65535),

	DB_POOL_CONNECTION_LIMIT: boundedInteger(10, 1, 100),
	DB_POOL_QUEUE_LIMIT: boundedInteger(0, 0, 10000),
	DB_POOL_MAX_IDLE: boundedInteger(10, 0, 100),
	DB_POOL_IDLE_TIMEOUT_MS: boundedInteger(60000, 1000, 3600000),

	LOGIN_RATE_LIMIT_MAX: boundedInteger(10, 1, 1000),
	LOGIN_RATE_LIMIT_WINDOW_MS: boundedInteger(900000, 60000, 86400000),
	SESSION_DURATION_DAYS: z.coerce.number().int().refine((value) => value === 7, {
		message: "must remain the approved fixed value of 7 days",
	}).default(7),
	SESSION_VALIDATION_INTERVAL_MS: boundedInteger(60000, 1000, 3600000),
	SESSION_ACTIVITY_TOUCH_INTERVAL_MINUTES: boundedInteger(5, 1, 1440),
	ALERT_POLL_INTERVAL_MS: boundedInteger(1000, 100, 60000),
	ALERT_POLL_BATCH_SIZE: boundedInteger(500, 1, 10000),
	AUDIO_AUTHORIZATION_LOOKBACK_LIMIT: boundedInteger(1000, 1, 10000),
	AUDIO_OUTPUT_DIR: z.string().trim().min(1).default("public/audio"),
	LOG_LEVEL: z.enum(["trace", "debug", "info", "warn", "error", "fatal", "silent"]).default("info"),
	LOG_PRETTY: booleanFromEnv(false),
	SHUTDOWN_TIMEOUT_MS: boundedInteger(15000, 1000, 120000),

	EDGE_TTS_VOICE: z.string().trim().min(1).default("en-IN-NeerjaNeural"),
	EDGE_TTS_OUTPUT_FORMAT: z.string().trim().min(1).default("audio-24khz-96kbitrate-mono-mp3"),
	EDGE_TTS_PITCH: z.string().trim().min(1).default("+2%"),
	EDGE_TTS_RATE: z.string().trim().min(1).default("-10%"),
	EDGE_TTS_VOLUME: z.string().trim().min(1).default("100%"),
	EDGE_TTS_TIMEOUT_MS: boundedInteger(20000, 1000, 120000),
	EDGE_TTS_MAX_RETRIES: boundedInteger(2, 0, 10),
	EDGE_TTS_RETRY_BASE_DELAY_MS: boundedInteger(750, 0, 60000),
	EDGE_TTS_RETRY_MAX_DELAY_MS: boundedInteger(8000, 0, 300000),
	EDGE_TTS_RETRY_BUDGET_MS: boundedInteger(45000, 0, 600000),

	KOKORO_ENABLED: booleanFromEnv(true),
	KOKORO_PREWARM: booleanFromEnv(false),
	KOKORO_MODEL_ID: z.string().trim().min(1).default("onnx-community/Kokoro-82M-v1.0-ONNX"),
	KOKORO_DTYPE: z.enum(["fp32", "fp16", "q8", "q4", "q4f16"]).default("q8"),
	KOKORO_VOICE: z.string().trim().min(1).default("af_heart"),
	KOKORO_SPEED: z.coerce.number().finite().min(0.25).max(4).default(1),
	KOKORO_CACHE_DIR: z.string().trim().min(1).default(".cache/kokoro"),
	KOKORO_COOLDOWN_MS: boundedInteger(300000, 1000, 3600000),
	KOKORO_FAILURE_THRESHOLD: boundedInteger(3, 1, 100),
	AUDIO_QUEUE_CONCURRENCY: boundedInteger(2, 1, 16),
	AUDIO_QUEUE_MAX_SIZE: boundedInteger(1000, 1, 100000),
	TTS_MP3_BITRATE_KBPS: boundedInteger(64, 32, 320),
});

const parsed = environmentSchema.safeParse(process.env);

if (!parsed.success) {
	const issues = parsed.error.issues
		.map((issue) => `${issue.path.join(".") || "environment"}: ${issue.message}`)
		.join("; ");
	throw new Error(`Invalid Curovox environment configuration: ${issues}`);
}

export const environment = Object.freeze(parsed.data);
export type Environment = typeof environment;
