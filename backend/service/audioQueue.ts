import { logger } from "../config/logger";

type AudioTask = {
	key: string;
	run: () => Promise<void>;
	onError?: (error: Error, key: string) => void;
};

export type AudioQueueStats = {
	queued: number;
	active: number;
	concurrency: number;
	maxQueueSize: number;
};

export type AudioTaskQueueOptions = {
	concurrency?: number;
	maxQueueSize?: number;
	onError?: (error: Error, key: string) => void;
	onDrop?: (key: string, reason: "queue-full", stats: AudioQueueStats) => void;
};

export type AudioRepairAttemptResult = "accepted" | "retry" | "drop";

export type AudioRepairSchedulerOptions = {
	maxPending: number;
	maxAttempts: number;
	deadlineMs: number;
	baseDelayMs: number;
	maxDelayMs: number;
	now?: () => number;
	setTimer?: (callback: () => void, delayMs: number) => ReturnType<typeof setTimeout>;
	clearTimer?: (timer: ReturnType<typeof setTimeout>) => void;
	onDrop?: (key: string, reason: "capacity" | "attempts" | "deadline") => void;
};

export type EnqueueResult = "enqueued" | "duplicate" | "full";

// Small in-process queue for non-critical audio work. The queue is deliberately
// process-local: TTS is an enhancement, not part of the alert delivery path, and
// the existing deployment does not use an external job system.
export class AudioTaskQueue {
	private readonly concurrency: number;
	private readonly maxQueueSize: number;
	private readonly onError?: (error: Error, key: string) => void;
	private readonly onDrop?: (
		key: string,
		reason: "queue-full",
		stats: AudioQueueStats
	) => void;
	private readonly queue: AudioTask[] = [];
	private readonly pendingKeys = new Set<string>();
	private readonly idleWaiters: Array<() => void> = [];
	private activeCount = 0;

	constructor(options: AudioTaskQueueOptions = {}) {
		this.concurrency = Math.max(1, Math.floor(options.concurrency ?? 2));
		this.maxQueueSize = Math.max(1, Math.floor(options.maxQueueSize ?? 1000));
		this.onError = options.onError;
		this.onDrop = options.onDrop;
	}

	has(key: string): boolean {
		return this.pendingKeys.has(key);
	}

	get size(): number {
		return this.queue.length;
	}

	get active(): number {
		return this.activeCount;
	}

	get stats(): AudioQueueStats {
		return {
			queued: this.queue.length,
			active: this.activeCount,
			concurrency: this.concurrency,
			maxQueueSize: this.maxQueueSize,
		};
	}

	// Deduplicates queued/running work by key. When saturated, the new task is
	// rejected rather than evicting already accepted work or growing unbounded.
	enqueue(
		key: string,
		run: () => Promise<void>,
		onError?: (error: Error, key: string) => void
	): EnqueueResult {
		if (this.pendingKeys.has(key)) return "duplicate";

		if (this.queue.length >= this.maxQueueSize) {
			const stats = this.stats;

			logger.warn({ event: "audio_queue_task_dropped", key, stats }, "Audio queue is full; dropping task");
			this.onDrop?.(key, "queue-full", stats);

			return "full";
		}

		this.pendingKeys.add(key);
		this.queue.push({ key, run, onError });
		this.pump();

		return "enqueued";
	}

	waitForIdle(): Promise<void> {
		if (this.activeCount === 0 && this.queue.length === 0) return Promise.resolve();

		return new Promise((resolve) => {
			this.idleWaiters.push(resolve);
		});
	}

	private pump(): void {
		while (this.activeCount < this.concurrency && this.queue.length > 0) {
			const task = this.queue.shift();

			if (!task) return;

			this.activeCount += 1;
			let taskError: Error | undefined;

			Promise.resolve()
				.then(() => task.run())
				.catch((error) => {
					taskError = error as Error;

					logger.error({ event: "audio_task_failed", key: task.key, err: taskError }, "Audio task failed");
				})
				.finally(() => {
					this.activeCount -= 1;
					this.pendingKeys.delete(task.key);
					if (taskError) {
						try {
							(task.onError ?? this.onError)?.(taskError, task.key);
						} catch (callbackError) {
							logger.error({ event: "audio_queue_error_callback_failed", err: callbackError }, "Audio queue error callback failed");
						}
					}
					this.pump();
					this.notifyIfIdle();
				});
		}

		this.notifyIfIdle();
	}

	private notifyIfIdle(): void {
		if (this.activeCount !== 0 || this.queue.length !== 0) return;

		while (this.idleWaiters.length > 0) {
			this.idleWaiters.shift()?.();
		}
	}
}

/**
 * Schedules bounded repair attempts outside the critical alert queue. A repair
 * never owns a queue slot, so it cannot delay live alert delivery or grow
 * without limit. The task decides whether the alert is still active before
 * attempting to enqueue generation work.
 */
export class AudioRepairScheduler {
	private readonly maxPending: number;
	private readonly maxAttempts: number;
	private readonly deadlineMs: number;
	private readonly baseDelayMs: number;
	private readonly maxDelayMs: number;
	private readonly now: () => number;
	private readonly setTimer: (
		callback: () => void,
		delayMs: number
	) => ReturnType<typeof setTimeout>;
	private readonly clearTimer: (timer: ReturnType<typeof setTimeout>) => void;
	private readonly onDrop?: (key: string, reason: "capacity" | "attempts" | "deadline") => void;
	private readonly pending = new Map<string, {
		attempts: number;
		deadline: number;
		timer?: ReturnType<typeof setTimeout>;
		run: () => Promise<AudioRepairAttemptResult> | AudioRepairAttemptResult;
	}>();

	constructor(options: AudioRepairSchedulerOptions) {
		this.maxPending = Math.max(1, Math.floor(options.maxPending));
		this.maxAttempts = Math.max(1, Math.floor(options.maxAttempts));
		this.deadlineMs = Math.max(1, Math.floor(options.deadlineMs));
		this.baseDelayMs = Math.max(0, Math.floor(options.baseDelayMs));
		this.maxDelayMs = Math.max(this.baseDelayMs, Math.floor(options.maxDelayMs));
		this.now = options.now ?? Date.now;
		this.setTimer = options.setTimer ?? ((callback, delayMs) => setTimeout(callback, delayMs));
		this.clearTimer = options.clearTimer ?? ((timer) => clearTimeout(timer));
		this.onDrop = options.onDrop;
	}

	get size(): number {
		return this.pending.size;
	}

	schedule(
		key: string,
		run: () => Promise<AudioRepairAttemptResult> | AudioRepairAttemptResult
	): boolean {
		if (this.pending.has(key)) return true;
		if (this.pending.size >= this.maxPending) {
			this.onDrop?.(key, "capacity");
			return false;
		}

		const entry = {
			attempts: 0,
			deadline: this.now() + this.deadlineMs,
			run,
		};
		this.pending.set(key, entry);
		this.scheduleAttempt(key, entry, 0);
		return true;
	}

	dispose(): void {
		for (const entry of this.pending.values()) {
			if (entry.timer !== undefined) this.clearTimer(entry.timer);
		}
		this.pending.clear();
	}

	private scheduleAttempt(
		key: string,
		entry: {
			attempts: number;
			deadline: number;
			timer?: ReturnType<typeof setTimeout>;
			run: () => Promise<AudioRepairAttemptResult> | AudioRepairAttemptResult;
		},
		delayMs: number
	): void {
		entry.timer = this.setTimer(() => {
			entry.timer = undefined;
			void this.executeAttempt(key, entry);
		}, delayMs);
	}

	private async executeAttempt(
		key: string,
		entry: {
			attempts: number;
			deadline: number;
			timer?: ReturnType<typeof setTimeout>;
			run: () => Promise<AudioRepairAttemptResult> | AudioRepairAttemptResult;
		}
	): Promise<void> {
		if (this.pending.get(key) !== entry) return;
		if (this.now() >= entry.deadline) {
			this.finish(key, entry, "deadline");
			return;
		}
		if (entry.attempts >= this.maxAttempts) {
			this.finish(key, entry, "attempts");
			return;
		}

		entry.attempts += 1;
		let result: AudioRepairAttemptResult;
		try {
			result = await entry.run();
		} catch {
			result = "retry";
		}

		if (this.pending.get(key) !== entry) return;
		if (result === "accepted" || result === "drop") {
			this.pending.delete(key);
			return;
		}
		if (this.now() >= entry.deadline || entry.attempts >= this.maxAttempts) {
			this.finish(key, entry, this.now() >= entry.deadline ? "deadline" : "attempts");
			return;
		}

		const exponentialDelay = this.baseDelayMs * (2 ** (entry.attempts - 1));
		this.scheduleAttempt(key, entry, Math.min(this.maxDelayMs, exponentialDelay));
	}

	private finish(
		key: string,
		entry: { timer?: ReturnType<typeof setTimeout> },
		reason: "attempts" | "deadline"
	): void {
		if (this.pending.get(key) !== entry) return;
		if (entry.timer !== undefined) this.clearTimer(entry.timer);
		this.pending.delete(key);
		this.onDrop?.(key, reason);
	}
}
