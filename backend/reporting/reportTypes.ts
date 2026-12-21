import type { RowDataPacket } from "mysql2/promise";
import type {
	DailyCallData,
	GraphDataPoint,
	NcbEspRow,
	ProcessedReport,
	ReportCounts,
} from "../types";

export interface ReportQuery {
	fromDate?: string;
	toDate?: string;
	clientId?: string;
}

export interface ReportQueryExecutor {
	query<T extends RowDataPacket[]>(
		sql: string,
		values: unknown[],
	): Promise<[T, unknown]>;
}

export type ReportRepositoryDatabase = ReportQueryExecutor;

export interface GeneratedReportResult {
	data: ProcessedReport[];
	counts: ReportCounts;
}

export interface WeeklyReportResult {
	range: {
		fromDate: string;
		toDate: string;
	};
	graphData: GraphDataPoint[];
	todayCounts: ReportCounts;
}

export interface DailyCallMap {
	[date: string]: DailyCallData;
}

export type ReportRows = NcbEspRow[];
