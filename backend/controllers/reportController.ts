import { Request, Response } from "express";
import { pool } from "../config/db";
import { resolveReportClient } from "../reporting/reportAccess";
import { logger } from "../config/logger";
import { apiError, developmentErrorCode } from "../middleware/apiError";
import { errorContext } from "../config/errorContext";
import { isReportDateRangeValid } from "../reporting/reportValidation";
import { findGeneratedReportRows } from "../reporting/reportRepository";
import { generateGeneratedReport } from "../reporting/reportService";
import type { ReportQuery } from "../reporting/reportTypes";

const getAllReports = async (req: Request<unknown, unknown, unknown, ReportQuery>, res: Response): Promise<void> => {
	try {
		const { fromDate, toDate } = req.query;

		if (!isReportDateRangeValid(fromDate, toDate)) {
			res.status(400).json(apiError({ code: "REPORT_DATES_INVALID", message: "Dates required" }));
			return;
		}
		const access = await resolveReportClient(req, pool);
		if ("status" in access) {
			res.status(access.status).json(apiError({ code: access.code, message: access.message }));
			return;
		}
		const reportFromDate = String(fromDate);
		const reportToDate = String(toDate);

		const reports = await findGeneratedReportRows(pool, access.client.id, reportToDate);
		const report = generateGeneratedReport(reports, reportFromDate, reportToDate);

		res.json({
			success: true,
			data: report.data,
			counts: report.counts,
			client: access.client,
		});
	} catch (error) {
		logger.error({
			...errorContext(error),
			event: "report_request_failed",
			operation: "get_all_reports",
		}, "Report request failed");

		if (error instanceof RangeError) {
			res.status(500).json(apiError({
				code: "REPORT_RANGE_TOO_LARGE",
				message: "Too much data to process. Please select a smaller date range",
				error,
			}));
			return;
		}

		res.status(500).json(apiError({
			code: developmentErrorCode(error, "REPORT_FAILED"),
			message: "Report generation failed.",
			error,
		}));
	}
};

export { getAllReports };
