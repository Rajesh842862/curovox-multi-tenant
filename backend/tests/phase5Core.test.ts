import { describe, expect, it, vi } from "vitest";
import {
	AudioRepairScheduler,
	AudioTaskQueue,
} from "../service/audioQueue";
import { TenantAlertState } from "../service/tenantAlertState";
import { TenantEventProcessor } from "../service/tenantEventProcessor";
import { isActiveAudioAuthorized } from "../service/audioAuthorization";
import type { NcbEspData } from "../types";

const event = (overrides: Partial<NcbEspData> = {}): NcbEspData => ({
	sno: 1,
	room: "A0108",
	floor: "1",
	callType: "calling",
	device_type: "Bed Module",
	card_number: "CARD-1",
	location: "Room",
	tower: "A",
	placeType: "Room",
	attended: "No",
	date: "2026-12-19",
	time: "12:00:00",
	time_of_DB: "12:00:00",
	emp_no: "EMP-1",
	name: "Synthetic",
	designation: "Test",
	...overrides,
});

describe("Phase 5 tenant and audio characterization", () => {
	it("keeps tenant state isolated and orders Code Blue before Emergency and Calling", async () => {
		const state = new TenantAlertState();
		const clients = {
			resolveMany: vi.fn(async (codes: Array<string | null>) => new Map(
				codes.filter((code): code is string => code !== null).map((code) => [
					code,
					{ id: code === "TENANT-A" ? 101 : 202, clientCode: code, clientName: code, status: "active" as const },
				]),
			)),
		};
		const processor = new TenantEventProcessor(clients as never, state);

		await processor.process({ ...event({ sno: 1, callType: "calling" }), client_code: "TENANT-A" });
		await processor.process({ ...event({ sno: 2, callType: "emergency", room: "A0109" }), client_code: "TENANT-A" });
		await processor.process({ ...event({ sno: 3, callType: "code blue", room: "A0110" }), client_code: "TENANT-A" });
		await processor.process({ ...event({ sno: 4, room: "B0201" }), client_code: "TENANT-B" });

		expect(state.snapshot(101).map((item) => item.callType)).toEqual([
			"code blue",
			"emergency",
			"calling",
		]);
		expect(state.snapshot(101).every((item) => item.room.startsWith("A"))).toBe(true);
		expect(state.snapshot(202).map((item) => item.room)).toEqual(["B0201"]);
		expect(processor.lastProcessedSno).toBe(4);
	});

	it("rejects unknown tenant events without publishing them into tenant state", async () => {
		const state = new TenantAlertState();
		const clients = { resolveMany: vi.fn(async () => new Map()) };
		const processor = new TenantEventProcessor(clients as never, state);

		const result = await processor.process({ ...event(), client_code: "UNKNOWN" });

		expect(result).toEqual({ kind: "excluded" });
		expect(state.activeClientIds()).toEqual([]);
		expect(processor.lastProcessedSno).toBe(1);
	});

	it("deduplicates identical active events and removes them on end-call events", () => {
		const state = new TenantAlertState();
		const first = event({ sno: 1 });
		const duplicate = event({ sno: 2 });
		const cancel = event({ sno: 3, callType: "cancel" });

		expect(state.apply(101, first)).toBe("applied");
		expect(state.apply(101, duplicate)).toBe("duplicate");
		expect(state.snapshot(101)).toHaveLength(1);
		expect(state.apply(101, cancel)).toBe("applied");
		expect(state.snapshot(101)).toEqual([]);
	});

	it("authorizes audio only when the file matches an active tenant alert", () => {
		const activeAlert = event({ room: "A0108", device_type: "Bed Module", callType: "calling" });

		expect(isActiveAudioAuthorized([activeAlert], "A0108_Bed Module_calling.mp3")).toBe(true);
		expect(isActiveAudioAuthorized([activeAlert], "B0201_Bed Module_calling.mp3")).toBe(false);
		expect(isActiveAudioAuthorized([], "A0108_Bed Module_calling.mp3")).toBe(false);
	});

	it("enforces queue capacity, deduplicates keys, and reports task failures", async () => {
		let release!: () => void;
		const firstTask = new Promise<void>((resolve) => { release = resolve; });
		const failed = vi.fn();
		const dropped = vi.fn();
		const queue = new AudioTaskQueue({
			concurrency: 1,
			maxQueueSize: 1,
			onDrop: dropped,
		});

		expect(queue.enqueue("first", async () => firstTask)).toBe("enqueued");
		expect(queue.enqueue("first", async () => undefined)).toBe("duplicate");
		expect(queue.enqueue("second", async () => undefined)).toBe("enqueued");
		expect(queue.enqueue("third", async () => undefined)).toBe("full");
		expect(dropped).toHaveBeenCalledWith("third", "queue-full", expect.objectContaining({ maxQueueSize: 1 }));

		release();
		await queue.waitForIdle();
		expect(queue.stats.active).toBe(0);
		expect(queue.stats.queued).toBe(0);

		const failingQueue = new AudioTaskQueue({ onError: failed });
		expect(failingQueue.enqueue("failure", async () => { throw new Error("synthetic"); })).toBe("enqueued");
		await failingQueue.waitForIdle();
		expect(failed).toHaveBeenCalledWith(expect.any(Error), "failure");
	});

	it("coalesces repair keys and bounds retry attempts", async () => {
		const timers: Array<() => void> = [];
		const dropped = vi.fn();
		let attempts = 0;
		const scheduler = new AudioRepairScheduler({
			maxPending: 1,
			maxAttempts: 2,
			deadlineMs: 10_000,
			baseDelayMs: 0,
			maxDelayMs: 0,
			setTimer: (callback) => {
				timers.push(callback);
				return timers.length as unknown as ReturnType<typeof setTimeout>;
			},
			clearTimer: vi.fn(),
			onDrop: dropped,
		});

		expect(scheduler.schedule("tenant-a:audio", () => {
			attempts += 1;
			return "retry";
		})).toBe(true);
		expect(scheduler.schedule("tenant-a:audio", () => "accepted")).toBe(true);
		expect(scheduler.size).toBe(1);

		timers.shift()?.();
		await Promise.resolve();
		timers.shift()?.();
		await Promise.resolve();

		expect(attempts).toBe(2);
		expect(scheduler.size).toBe(0);
		expect(dropped).toHaveBeenCalledWith("tenant-a:audio", "attempts");
		scheduler.dispose();
	});
});
