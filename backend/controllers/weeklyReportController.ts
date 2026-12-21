import { Request, Response } from "express";
import { pool } from "../config/db";
import { resolveReportClient } from "../reporting/reportAccess";
import { findWeeklyReportRows } from "../reporting/reportRepository";
import { generateWeeklyReport, weeklyDateRange } from "../reporting/reportService";
import { logger } from "../config/logger";
import { apiError, developmentErrorCode } from "../middleware/apiError";
import { errorContext } from "../config/errorContext";

const getWeeklyReports = async (req: Request, res: Response): Promise<void> => {
	try {
		const today = new Date();
		const access = await resolveReportClient(req, pool);
		if ("status" in access) {
			res.status(access.status).json(apiError({ code: access.code, message: access.message }));
			return;
		}

		const { fromDate, toDate } = weeklyDateRange(today);
		const reports = await findWeeklyReportRows(pool, access.client.id, fromDate, toDate);
		const report = generateWeeklyReport(reports, today);

		res.json({
			success: true,
			range: report.range,
			graphData: report.graphData,
			todayCounts: report.todayCounts,
			client: access.client,
		});
	} catch (err) {
		logger.error({
			...errorContext(err),
			event: "weekly_report_request_failed",
			operation: "get_weekly_reports",
		}, "Weekly report request failed");
		res.status(500).json(apiError({
			code: developmentErrorCode(err, "WEEKLY_REPORT_FAILED"),
			message: "Weekly report generation failed.",
			error: err,
		}));
	}
};

export { getWeeklyReports };
