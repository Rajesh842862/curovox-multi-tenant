import { Request, Response } from "express";
import { pool } from "../config/db";
import reportGenerate from "../utils/reportGenerate";
import { ProcessedReport, ReportCounts } from "../types";
import { resolveReportClient } from "../reporting/reportAccess";
import { logger } from "../config/logger";
import { apiError, developmentErrorCode } from "../middleware/apiError";
import { errorContext } from "../config/errorContext";

interface ReportQuery {
	fromDate?: string;
	toDate?: string;
	clientId?: string;
}

const getAllReports = async (req: Request<unknown, unknown, unknown, ReportQuery>, res: Response): Promise<void> => {
	try {
		const { fromDate, toDate } = req.query;

		if (!fromDate || !toDate || !/^\d{4}-\d{2}-\d{2}$/.test(fromDate) || !/^\d{4}-\d{2}-\d{2}$/.test(toDate) || fromDate > toDate) {
			res.status(400).json(apiError({ code: "REPORT_DATES_INVALID", message: "Dates required" }));
			return;
		}
		const access = await resolveReportClient(req, pool);
		if ("status" in access) {
			res.status(access.status).json(apiError({ code: access.code, message: access.message }));
			return;
		}

		const query = `
      SELECT n.*
      FROM ncb_esp n
      INNER JOIN clients c ON c.client_code = n.client_code
        AND c.id = ? AND c.status = 'active'
      WHERE n.date BETWEEN ? AND ?
      ORDER BY date DESC, time DESC, sno DESC
    `;

		const [reports] = await pool.query(query, [access.client.id, fromDate, toDate]);
		const processedReports = reportGenerate(reports as any);

		const counts: ReportCounts = {
			total_count: 0,
			calling_count: 0,
			emergency_count: 0,
			code_blue_count: 0,
			cancel_count: 0,
			acknowledged_count: 0,
			reset_count: 0,
			bed_count: 0,
			toilet_count: 0,
		};

		for (let i = 0; i < processedReports.length; i++) {
			const item = processedReports[i];

			counts.total_count++;

			const startType = item.callType?.toLowerCase();
			const hasEmergency = item.emergency === "emergency";
			const hasCodeBlue = item.codeBlue === "code blue";
			const deviceType = item?.device_type?.toLowerCase().trim() || "";
			const isBed = ["bed", "bed module"];
			const isToilet = [
				"toilet",
				"rest room",
				"restroom",
				"wash room",
				"washroom",
				"bath room",
				"bathroom",
				"rest",
			];

			if (deviceType) {
				if (isBed.some((k) => deviceType.includes(k))) {
					counts.bed_count++;
				} else if (isToilet.some((k) => deviceType.includes(k))) {
					counts.toilet_count++;
				}
			}

			if (startType === "calling") {
				counts.calling_count++;
			} else if (startType === "emergency") {
				counts.emergency_count++;
			} else if (startType === "code blue") {
				counts.code_blue_count++;
			}

			if (hasCodeBlue && startType !== "code blue") {
				counts.code_blue_count++;
			}

			if (hasEmergency && startType !== "emergency") {
				counts.emergency_count++;
			}

			if (item.status === "Cancelled") {
				counts.cancel_count++;
			} else if (item.status === "Acknowledged") {
				counts.acknowledged_count++;
			} else if (item.status === "Reset") {
				counts.reset_count++;
			}
		}

		res.json({
			success: true,
			data: processedReports,
			counts,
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
