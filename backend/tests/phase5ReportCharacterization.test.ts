import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Request, Response } from "express";
import type { AuthenticatedIdentity } from "../auth/auth.types";
import type { NcbEspRow } from "../types";

const { queryMock, resolveReportClientMock } = vi.hoisted(() => ({
	queryMock: vi.fn(),
	resolveReportClientMock: vi.fn(),
}));

vi.mock("../config/db", () => ({
	pool: {
		query: queryMock,
	},
}));

vi.mock("../reporting/reportAccess", () => ({
	resolveReportClient: resolveReportClientMock,
}));

import { getAllReports } from "../controllers/reportController";
import { getWeeklyReports } from "../controllers/weeklyReportController";
import reportGenerate from "../utils/reportGenerate";

const identity: AuthenticatedIdentity = {
	id: 7,
	name: "Synthetic User",
	email: "synthetic@example.test",
	role: "user",
	clientId: 101,
	clientCode: "TENANT-A",
	resetPermission: "allowed",
};

const row = (overrides: Partial<NcbEspRow> = {}): NcbEspRow => ({
	sno: 1,
	room: "A0101",
	floor: "1",
	callType: "calling",
	device_type: "Bed Module",
	card_number: "CARD-1",
	location: "North Wing",
	tower: "A",
	placeType: "Room",
	attended: "No",
	date: "2026-12-18",
	time: "23:59:00",
	time_of_DB: "2026-12-18 23:59:00",
	emp_no: "EMP-1",
	name: "Synthetic Nurse",
	designation: "Nurse",
	...overrides,
}) as NcbEspRow;

const responseFor = () => {
	const response = {
		status: vi.fn().mockReturnThis(),
		json: vi.fn().mockReturnThis(),
	};
	return response as unknown as Response & {
		status: ReturnType<typeof vi.fn>;
		json: ReturnType<typeof vi.fn>;
	};
};

const requestFor = (query: Record<string, string>): Request =>
	({ query, authenticatedIdentity: identity } as unknown as Request);

describe("Phase 5 report characterization baseline", () => {
	beforeEach(() => {
		queryMock.mockReset();
		resolveReportClientMock.mockReset();
		resolveReportClientMock.mockResolvedValue({
			client: { id: 101, clientCode: "TENANT-A", clientName: "Tenant A" },
		});
		vi.useFakeTimers();
		vi.setSystemTime(new Date("2026-12-19T12:00:00"));
	});

	afterEach(() => {
		vi.useRealTimers();
	});

	it("captures cross-midnight acknowledgement duration and source identity boundaries", () => {
		const output = reportGenerate([
			row({ sno: 1, room: "101", tower: "A", location: "North", device_type: "Bed Module" }),
			row({
				sno: 2,
				room: "101",
				tower: "A",
				location: "North",
				device_type: "Bed Module",
				callType: "acknowledged",
				date: "2026-12-19",
				time: "00:01:00",
				time_of_DB: "2026-12-19 00:01:00",
				attended: "Yes",
				emp_no: "EMP-2",
				name: "Responder",
				designation: "Nurse",
			}),
			row({ sno: 3, room: "101", tower: "A", location: "North", device_type: "Toilet Module", callType: "calling" }),
			row({ sno: 4, room: "101", tower: "B", location: "North", device_type: "Bed Module", callType: "calling" }),
		]);

		expect(output).toEqual([
			{
				sno: 1,
				room: "101",
				floor: "1",
				device_type: "Bed Module",
				callType: "calling",
				card_number: "CARD-1",
				location: "North",
				tower: "A",
				placeType: "Room",
				attended: "Yes",
				date: "2026-12-18",
				time: "23:59:00",
				time_of_DB: "2026-12-18 23:59:00",
				emp_no: "EMP-2",
				name: "Responder",
				designation: "Nurse",
				emergency: "-",
				emergencyTime: "-",
				codeBlue: "-",
				codeBlueTime: "-",
				duration: 120,
				status: "Acknowledged",
				statusTime: "2026-12-19T00:01:00",
				startTime: "2026-12-18T23:59:00",
				callRaised: "calling",
			},
			{
				sno: 3,
				room: "101",
				floor: "1",
				device_type: "Toilet Module",
				callType: "calling",
				card_number: "CARD-1",
				location: "North",
				tower: "A",
				placeType: "Room",
				attended: "No",
				date: "2026-12-18",
				time: "23:59:00",
				time_of_DB: "2026-12-18 23:59:00",
				emp_no: "",
				name: "",
				designation: "",
				emergency: "-",
				emergencyTime: "-",
				codeBlue: "-",
				codeBlueTime: "-",
				duration: null,
				status: "Running ⏳",
				statusTime: "-",
				startTime: "2026-12-18T23:59:00",
				callRaised: "calling",
			},
			{
				sno: 4,
				room: "101",
				floor: "1",
				device_type: "Bed Module",
				callType: "calling",
				card_number: "CARD-1",
				location: "North",
				tower: "B",
				placeType: "Room",
				attended: "No",
				date: "2026-12-18",
				time: "23:59:00",
				time_of_DB: "2026-12-18 23:59:00",
				emp_no: "",
				name: "",
				designation: "",
				emergency: "-",
				emergencyTime: "-",
				codeBlue: "-",
				codeBlueTime: "-",
				duration: null,
				status: "Running ⏳",
				statusTime: "-",
				startTime: "2026-12-18T23:59:00",
				callRaised: "calling",
			},
		]);
	});

	it("captures escalation, terminal statuses, classification counts, and CSV-compatible rows", async () => {
		const rows = [
			row({ sno: 1, room: "A0101", callType: "calling", device_type: "Bed Module", date: "2026-12-19", time: "08:00:00" }),
			row({ sno: 2, room: "A0101", callType: "cancel", date: "2026-12-19", time: "08:05:00" }),
			row({ sno: 3, room: "A0102", callType: "emergency", device_type: "Toilet Module", date: "2026-12-19", time: "09:00:00" }),
			row({ sno: 4, room: "A0102", callType: "acknowledged", device_type: "Toilet Module", date: "2026-12-19", time: "09:10:00" }),
			row({ sno: 5, room: "A0103", callType: "calling", date: "2026-12-19", time: "10:00:00" }),
			row({ sno: 6, room: "A0103", callType: "code blue", date: "2026-12-19", time: "10:01:00" }),
			row({ sno: 7, room: "A0103", callType: "reset", date: "2026-12-19", time: "10:03:00" }),
		];
		queryMock.mockResolvedValueOnce([rows]);

		const response = responseFor();
		await getAllReports(requestFor({ fromDate: "2026-12-19", toDate: "2026-12-19" }), response);

		expect(response.status).not.toHaveBeenCalled();
		expect(response.json).toHaveBeenCalledWith(expect.objectContaining({
			success: true,
			counts: {
				total_count: 3,
				calling_count: 2,
				emergency_count: 1,
				code_blue_count: 1,
				cancel_count: 1,
				acknowledged_count: 1,
				reset_count: 1,
				bed_count: 2,
				toilet_count: 1,
			},
		}));

		const body = response.json.mock.calls[0][0];
		expect(body.data).toHaveLength(3);
		expect(body.data.every((item: Record<string, unknown>) => !("audio" in item) && !("order" in item))).toBe(true);
		expect(body.data[0]).toMatchObject({ status: "Cancelled", duration: 300, emp_no: "", name: "" });
		expect(body.data[1]).toMatchObject({ status: "Acknowledged", duration: 600 });
		expect(body.data[2]).toMatchObject({ status: "Reset", duration: 180 });
		expect(queryMock).toHaveBeenCalledTimes(1);
		expect(queryMock.mock.calls[0][0]).toContain("INNER JOIN clients c");
		expect(queryMock.mock.calls[0][0]).toContain("c.id = ?");
		expect(queryMock.mock.calls[0][0]).toContain("n.date <= ?");
		expect(queryMock.mock.calls[0][0]).toContain("ORDER BY date ASC, time ASC, sno ASC");
		expect(queryMock.mock.calls[0][1]).toEqual([101, "2026-12-19"]);
	});

	it("captures date overlap behavior for a call opened before the requested range", async () => {
		queryMock.mockResolvedValueOnce([[
			row({ sno: 1, date: "2026-12-18", time: "23:59:00" }),
			row({ sno: 2, callType: "acknowledged", date: "2026-12-20", time: "00:01:00" }),
		]]);

		const response = responseFor();
		await getAllReports(requestFor({ fromDate: "2026-12-19", toDate: "2026-12-20" }), response);

		expect(response.json).toHaveBeenCalledWith(expect.objectContaining({
			data: [expect.objectContaining({
				startTime: "2026-12-18T23:59:00",
				statusTime: "2026-12-20T00:01:00",
				duration: 86520,
			})],
		}));
	});

	it("captures the weekly seven-day boundary, ascending graph points, and today counts", async () => {
		queryMock.mockResolvedValueOnce([[
			row({ sno: 1, room: "A0101", date: "2026-12-13", time: "08:00:00" }),
			row({ sno: 2, room: "A0102", device_type: "Toilet Module", date: "2026-12-19", time: "09:00:00" }),
			row({ sno: 3, room: "A0102", device_type: "Toilet Module", callType: "reset", date: "2026-12-19", time: "09:05:00" }),
		]]);

		const response = responseFor();
		await getWeeklyReports(requestFor({}), response);

		expect(response.json).toHaveBeenCalledWith(expect.objectContaining({
			success: true,
			range: { fromDate: "2026-12-13", toDate: "2026-12-19" },
			graphData: expect.arrayContaining([
				{ date: "2026-12-13", total_calls: 1, bed_count: 1, toilet_count: 0 },
				{ date: "2026-12-19", total_calls: 1, bed_count: 0, toilet_count: 1 },
			]),
			todayCounts: expect.objectContaining({
				total_count: 1,
				bed_count: 0,
				toilet_count: 1,
				reset_count: 1,
			}),
		}));
		expect(queryMock).toHaveBeenCalledTimes(1);
		expect(queryMock.mock.calls[0][0]).toContain("WHERE n.date BETWEEN ? AND ?");
		expect(queryMock.mock.calls[0][0]).toContain("ORDER BY date ASC, time ASC, sno ASC");
		expect(queryMock.mock.calls[0][1]).toEqual([101, "2026-12-13", "2026-12-19"]);
	});

	it("preserves strict invalid and reversed date range rejection", async () => {
		const invalidResponse = responseFor();
		await getAllReports(requestFor({ fromDate: "2026-02-30", toDate: "2026-03-01" }), invalidResponse);
		expect(invalidResponse.status).toHaveBeenCalledWith(400);
		expect(queryMock).not.toHaveBeenCalled();

		const reversedResponse = responseFor();
		await getAllReports(requestFor({ fromDate: "2026-03-02", toDate: "2026-03-01" }), reversedResponse);
		expect(reversedResponse.status).toHaveBeenCalledWith(400);
		expect(queryMock).not.toHaveBeenCalled();
	});
});
