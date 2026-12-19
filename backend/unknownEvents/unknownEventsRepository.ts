import { Pool, RowDataPacket } from "mysql2/promise";

export type UnknownEventClassification = "missing" | "invalid" | "inactive";

export interface UnknownEventFilters {
	search: string;
	classification: "" | UnknownEventClassification;
	eventType: string;
	fromDate: string;
	toDate: string;
	page: number;
	pageSize: number;
}

export interface UnknownEvent {
	sno: number;
	clientCode: string | null;
	room: string;
	floor: string;
	callType: string;
	deviceType: string;
	cardNumber: string;
	location: string;
	tower: string;
	placeType: string;
	attended: string;
	date: string;
	time: string;
	timeOfDb: string;
	employeeNumber: string;
	employeeName: string;
	designation: string;
	classification: UnknownEventClassification;
	matchedClientName: string | null;
	matchedClientStatus: "inactive" | null;
}

export interface UnknownEventSummary {
	total: number;
	missing: number;
	invalid: number;
	inactive: number;
}

export interface UnknownEventList {
	events: UnknownEvent[];
	total: number;
	summary: UnknownEventSummary;
}

interface UnknownEventRow extends RowDataPacket {
	sno: number;
	client_code: string | null;
	room: string;
	floor: string;
	callType: string;
	device_type: string;
	card_number: string;
	location: string;
	tower: string;
	placeType: string;
	attended: string;
	date: string;
	time: string;
	time_of_DB: string;
	emp_no: string;
	name: string;
	designation: string;
	classification: UnknownEventClassification;
	matched_client_name: string | null;
	matched_client_status: "inactive" | null;
}

interface CountRow extends RowDataPacket {
	total: number | string;
	missing: number | string;
	invalid: number | string;
	inactive: number | string;
}

const UNKNOWN_WHERE = `
	(n.client_code IS NULL OR TRIM(n.client_code) = '' OR c.id IS NULL OR c.status <> 'active')
`;

const CLASSIFICATION_SQL = `
	CASE
		WHEN n.client_code IS NULL OR TRIM(n.client_code) = '' THEN 'missing'
		WHEN c.id IS NULL THEN 'invalid'
		ELSE 'inactive'
	END
`;

const SEARCH_SQL = `
	(
		COALESCE(n.client_code, '') LIKE ?
		OR n.room LIKE ?
		OR n.floor LIKE ?
		OR n.location LIKE ?
		OR n.tower LIKE ?
		OR n.device_type LIKE ?
	)
`;

function mapEvent(row: UnknownEventRow): UnknownEvent {
	return {
		sno: row.sno,
		clientCode: row.client_code,
		room: row.room,
		floor: row.floor,
		callType: row.callType,
		deviceType: row.device_type,
		cardNumber: row.card_number,
		location: row.location,
		tower: row.tower,
		placeType: row.placeType,
		attended: row.attended,
		date: String(row.date),
		time: String(row.time),
		timeOfDb: String(row.time_of_DB),
		employeeNumber: row.emp_no,
		employeeName: row.name,
		designation: row.designation,
		classification: row.classification,
		matchedClientName: row.matched_client_name,
		matchedClientStatus: row.matched_client_status,
	};
}

export class MySqlUnknownEventsRepository {
	constructor(private readonly pool: Pool) {}

	async getSummary(): Promise<UnknownEventSummary> {
		const [rows] = await this.pool.execute<CountRow[]>(
			`SELECT
				COUNT(*) AS total,
				SUM(${CLASSIFICATION_SQL} = 'missing') AS missing,
				SUM(${CLASSIFICATION_SQL} = 'invalid') AS invalid,
				SUM(${CLASSIFICATION_SQL} = 'inactive') AS inactive
			 FROM ncb_esp n
			 LEFT JOIN clients c ON c.client_code = n.client_code
			 WHERE ${UNKNOWN_WHERE}`
		);
		const row = rows[0];
		return {
			total: Number(row?.total ?? 0),
			missing: Number(row?.missing ?? 0),
			invalid: Number(row?.invalid ?? 0),
			inactive: Number(row?.inactive ?? 0),
		};
	}

	async list(filters: UnknownEventFilters): Promise<UnknownEventList> {
		const params: (string | number)[] = [];
		const conditions = [UNKNOWN_WHERE];
		const search = filters.search.trim();

		if (search) {
			const term = `%${search}%`;
			conditions.push(SEARCH_SQL);
			params.push(term, term, term, term, term, term);
		}
		if (filters.classification) {
			conditions.push(`${CLASSIFICATION_SQL} = ?`);
			params.push(filters.classification);
		}
		if (filters.eventType) {
			conditions.push("LOWER(n.callType) = LOWER(?)");
			params.push(filters.eventType);
		}
		if (filters.fromDate) {
			conditions.push("n.date >= ?");
			params.push(filters.fromDate);
		}
		if (filters.toDate) {
			conditions.push("n.date <= ?");
			params.push(filters.toDate);
		}

		const where = conditions.join(" AND ");
		const offset = (filters.page - 1) * filters.pageSize;
		const select = `
			FROM ncb_esp n
			LEFT JOIN clients c ON c.client_code = n.client_code
			WHERE ${where}
		`;
		const [rows] = await this.pool.execute<UnknownEventRow[]>(
			`SELECT n.sno, n.client_code, n.room, n.floor, n.callType, n.device_type,
				n.card_number, n.location, n.tower, n.placeType, n.attended, n.date,
				n.time, DATE_FORMAT(n.time_of_DB, '%Y-%m-%d %H:%i:%s') AS time_of_DB,
				${CLASSIFICATION_SQL} AS classification,
				CASE WHEN c.status = 'inactive' THEN c.client_name ELSE NULL END AS matched_client_name,
				CASE WHEN c.status = 'inactive' THEN c.status ELSE NULL END AS matched_client_status
			 ${select}
			 ORDER BY n.time_of_DB DESC, n.sno DESC
			 LIMIT ? OFFSET ?`,
			[...params, filters.pageSize, offset]
		);
		const [totalRows] = await this.pool.execute<CountRow[]>(
			`SELECT COUNT(*) AS total ${select}`,
			params
		);

		return {
			events: rows.map(mapEvent),
			total: Number(totalRows[0]?.total ?? 0),
			summary: await this.getSummary(),
		};
	}

	async get(sno: number): Promise<UnknownEvent | null> {
		const [rows] = await this.pool.execute<UnknownEventRow[]>(
			`SELECT n.sno, n.client_code, n.room, n.floor, n.callType, n.device_type,
				n.card_number, n.location, n.tower, n.placeType, n.attended, n.date,
				n.time, DATE_FORMAT(n.time_of_DB, '%Y-%m-%d %H:%i:%s') AS time_of_DB,
				${CLASSIFICATION_SQL} AS classification,
				CASE WHEN c.status = 'inactive' THEN c.client_name ELSE NULL END AS matched_client_name,
				CASE WHEN c.status = 'inactive' THEN c.status ELSE NULL END AS matched_client_status
			 FROM ncb_esp n
			 LEFT JOIN clients c ON c.client_code = n.client_code
			 WHERE n.sno = ? AND ${UNKNOWN_WHERE}
			 LIMIT 1`,
			[sno]
		);
		return rows[0] ? mapEvent(rows[0]) : null;
	}
}
