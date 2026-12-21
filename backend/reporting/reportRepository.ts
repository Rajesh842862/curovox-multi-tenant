import type { NcbEspRow } from "../types";
import type { ReportRepositoryDatabase } from "./reportTypes";

const REPORT_COLUMNS = `
        n.sno, n.room, n.floor, n.callType, n.device_type, n.card_number,
        n.location, n.tower, n.placeType, n.attended, n.date, n.time,
        n.time_of_DB, n.emp_no, n.name, n.designation
`;

const generatedReportQuery = `
      SELECT${REPORT_COLUMNS}
      FROM ncb_esp n
      INNER JOIN clients c ON c.client_code = n.client_code
        AND c.id = ? AND c.status = 'active'
       WHERE n.date <= ?
       ORDER BY date ASC, time ASC, sno ASC
    `;

const weeklyReportQuery = `
      SELECT${REPORT_COLUMNS}
      FROM ncb_esp n
      INNER JOIN clients c ON c.client_code = n.client_code
        AND c.id = ? AND c.status = 'active'
      WHERE n.date BETWEEN ? AND ?
      ORDER BY date ASC, time ASC, sno ASC
    `;

/**
 * Loads all historical rows through the requested end date. The broad
 * historical boundary is intentional: a call opened before the selected
 * range may close inside it and must be paired before report filtering.
 */
export async function findGeneratedReportRows(
	database: ReportRepositoryDatabase,
	clientId: number,
	toDate: string,
): Promise<NcbEspRow[]> {
	const [rows] = await database.query<NcbEspRow[]>(generatedReportQuery, [clientId, toDate]);
	return rows;
}

export async function findWeeklyReportRows(
	database: ReportRepositoryDatabase,
	clientId: number,
	fromDate: string,
	toDate: string,
): Promise<NcbEspRow[]> {
	const [rows] = await database.query<NcbEspRow[]>(weeklyReportQuery, [clientId, fromDate, toDate]);
	return rows;
}

export const reportSql = {
	generated: generatedReportQuery,
	weekly: weeklyReportQuery,
};
