import reportGenerate from "../utils/reportGenerate";
import type {
	DailyCallData,
	GraphDataPoint,
	NcbEspRow,
	ProcessedReport,
	ReportCounts,
} from "../types";
import type { DailyCallMap, GeneratedReportResult, WeeklyReportResult } from "./reportTypes";

const BED_DEVICE_LABELS = ["bed", "bed module"];
const TOILET_DEVICE_LABELS = [
	"toilet",
	"rest room",
	"restroom",
	"wash room",
	"washroom",
	"bath room",
	"bathroom",
	"rest",
];

export const emptyReportCounts = (): ReportCounts => ({
	total_count: 0,
	calling_count: 0,
	emergency_count: 0,
	code_blue_count: 0,
	cancel_count: 0,
	acknowledged_count: 0,
	reset_count: 0,
	bed_count: 0,
	toilet_count: 0,
});

const isBedDevice = (deviceType: string): boolean =>
	BED_DEVICE_LABELS.some((label) => deviceType.includes(label));

const isToiletDevice = (deviceType: string): boolean =>
	TOILET_DEVICE_LABELS.some((label) => deviceType.includes(label));

export const countReports = (reports: ProcessedReport[]): ReportCounts => {
	const counts = emptyReportCounts();

	for (const item of reports) {
		counts.total_count++;

		const startType = item.callType?.toLowerCase();
		const hasEmergency = item.emergency === "emergency";
		const hasCodeBlue = item.codeBlue === "code blue";
		const deviceType = item.device_type?.toLowerCase().trim() || "";

		if (isBedDevice(deviceType)) counts.bed_count++;
		else if (isToiletDevice(deviceType)) counts.toilet_count++;

		if (startType === "calling") counts.calling_count++;
		else if (startType === "emergency") counts.emergency_count++;
		else if (startType === "code blue") counts.code_blue_count++;

		if (hasCodeBlue && startType !== "code blue") counts.code_blue_count++;
		if (hasEmergency && startType !== "emergency") counts.emergency_count++;

		if (item.status === "Cancelled") counts.cancel_count++;
		else if (item.status === "Acknowledged") counts.acknowledged_count++;
		else if (item.status === "Reset") counts.reset_count++;
	}

	return counts;
};

export function generateGeneratedReport(
	rows: NcbEspRow[],
	fromDate: string,
	toDate: string,
): GeneratedReportResult {
	const processedReports = reportGenerate(rows, { alreadySorted: true }).filter((report) => {
		const startDate = report.startTime.slice(0, 10);
		const endDate = report.statusTime === "-" ? toDate : report.statusTime.slice(0, 10);
		return startDate <= toDate && endDate >= fromDate;
	});

	return {
		data: processedReports,
		counts: countReports(processedReports),
	};
}

const formatDate = (date: Date): string => {
	const year = date.getFullYear();
	const month = String(date.getMonth() + 1).padStart(2, "0");
	const day = String(date.getDate()).padStart(2, "0");
	return `${year}-${month}-${day}`;
};

export const weeklyDateRange = (today: Date): { fromDate: string; toDate: string } => {
	const last7Days = new Date(today);
	last7Days.setDate(today.getDate() - 6);
	return {
		fromDate: formatDate(last7Days),
		toDate: formatDate(today),
	};
};

export function generateWeeklyReport(rows: NcbEspRow[], today: Date): WeeklyReportResult {
	const { fromDate, toDate } = weeklyDateRange(today);
	const processedReports = reportGenerate(rows, { alreadySorted: true });
	const dailyCalls: DailyCallMap = {};

	for (const item of processedReports) {
		if (!dailyCalls[item.date]) {
			dailyCalls[item.date] = {
				total_calls: 0,
				bed_count: 0,
				toilet_count: 0,
			};
		}

		dailyCalls[item.date].total_calls++;
		const deviceType = item.device_type?.toLowerCase().trim() || "";
		if (isBedDevice(deviceType)) dailyCalls[item.date].bed_count++;
		else if (isToiletDevice(deviceType)) dailyCalls[item.date].toilet_count++;
	}

	const todayStr = toDate;
	const todayReports = processedReports.filter((item) => item.date === todayStr);
	const todayCounts = countReports(todayReports);
	const graphData: GraphDataPoint[] = [];
	const firstDay = new Date(today);
	firstDay.setDate(today.getDate() - 6);

	for (let i = 0; i < 7; i++) {
		const date = new Date(firstDay);
		date.setDate(firstDay.getDate() + i);
		const dateStr = formatDate(date);
		const daily = dailyCalls[dateStr] ?? { total_calls: 0, bed_count: 0, toilet_count: 0 } satisfies DailyCallData;
		graphData.push({
			date: dateStr,
			total_calls: daily.total_calls,
			bed_count: daily.bed_count,
			toilet_count: daily.toilet_count,
		});
	}

	return {
		range: { fromDate, toDate },
		graphData,
		todayCounts,
	};
}
