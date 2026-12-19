import mysql, { RowDataPacket } from "mysql2/promise";
import mysql2Callback from "mysql2";
import EventEmitter from "events";
import { environment } from "./environment";
import { logger } from "./logger";

const requiredSchema = {
	clients: [
		"id", "client_code", "client_name", "email", "phone_number", "address",
		"status", "created_at", "updated_at",
	],
	users: [
		"id", "client_id", "name", "email", "password_hash", "role",
		"reset_permission", "status", "created_at", "updated_at",
	],
	user_sessions: [
		"session_id", "user_id", "login_at", "last_activity_at", "expires_at",
		"logout_at", "session_status", "logout_reason",
	],
	ncb_esp: [
		"sno", "room", "floor", "callType", "device_type", "card_number",
		"location", "tower", "placeType", "attended", "date", "time",
		"time_of_DB", "emp_no", "name", "designation", "client_code",
	],
} as const;

export class DatabaseSchemaError extends Error {
	readonly missingTables: string[];
	readonly missingColumns: Array<{ table: string; column: string }>;

	constructor(
		missingTables: string[],
		missingColumns: Array<{ table: string; column: string }>
	) {
		super("Required database schema elements are missing.");
		this.name = "DatabaseSchemaError";
		this.missingTables = missingTables;
		this.missingColumns = missingColumns;
	}
}

export const findMissingSchema = (actualColumns: Map<string, Set<string>>) => ({
	missingTables: Object.keys(requiredSchema).filter((table) => !actualColumns.has(table)),
	missingColumns: Object.keys(requiredSchema).flatMap((table) =>
		!actualColumns.has(table) ? [] : requiredSchema[table as keyof typeof requiredSchema]
			.filter((column) => !actualColumns.get(table)?.has(column))
			.map((column) => ({ table, column }))
	),
});

const pool = mysql.createPool({
	host: environment.DB_HOST,
	port: environment.DB_PORT,
	user: environment.DB_USER,
	password: environment.DB_PASS,
	database: environment.DB_NAME,
	dateStrings: true,
	waitForConnections: true,
	connectionLimit: environment.DB_POOL_CONNECTION_LIMIT,
	maxIdle: environment.DB_POOL_MAX_IDLE,
	idleTimeout: environment.DB_POOL_IDLE_TIMEOUT_MS,
	queueLimit: environment.DB_POOL_QUEUE_LIMIT,
});

// eslint-disable-next-line @typescript-eslint/no-explicit-any
const callbackPool: any = mysql2Callback.createPool({
	host: environment.DB_HOST,
	port: environment.DB_PORT,
	user: environment.DB_USER,
	password: environment.DB_PASS,
	database: environment.DB_NAME,
	dateStrings: true,
	waitForConnections: true,
	connectionLimit: environment.DB_POOL_CONNECTION_LIMIT,
	maxIdle: environment.DB_POOL_MAX_IDLE,
	idleTimeout: environment.DB_POOL_IDLE_TIMEOUT_MS,
	queueLimit: environment.DB_POOL_QUEUE_LIMIT,
});

(pool as unknown as EventEmitter).on("error", (err: Error) => {
	logger.error({ event: "database_pool_error", err }, "Unexpected MySQL pool error");
});

const verifyDatabaseConnection = async (): Promise<void> => {
	const connection = await pool.getConnection();
	connection.release();
};

const verifyDatabaseSchema = async (): Promise<void> => {
	const tableNames = Object.keys(requiredSchema);
	const placeholders = tableNames.map(() => "?").join(", ");
	const [rows] = await pool.execute<RowDataPacket[]>(
		`SELECT TABLE_NAME, COLUMN_NAME
		 FROM INFORMATION_SCHEMA.COLUMNS
		 WHERE TABLE_SCHEMA = DATABASE()
		   AND TABLE_NAME IN (${placeholders})`,
		tableNames
	);
	const actualColumns = new Map<string, Set<string>>();

	for (const row of rows) {
		const columns = actualColumns.get(row.TABLE_NAME) ?? new Set<string>();
		columns.add(row.COLUMN_NAME);
		actualColumns.set(row.TABLE_NAME, columns);
	}

	const { missingTables, missingColumns } = findMissingSchema(actualColumns);

	if (missingTables.length > 0 || missingColumns.length > 0) {
		throw new DatabaseSchemaError(missingTables, missingColumns);
	}
};

export {
	pool,
	callbackPool,
	requiredSchema,
	verifyDatabaseConnection,
	verifyDatabaseSchema,
};
