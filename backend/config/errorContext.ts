type DatabaseErrorShape = {
	code?: unknown;
	errno?: unknown;
	sqlState?: unknown;
	sqlMessage?: unknown;
	message?: unknown;
	name?: unknown;
	stack?: unknown;
};

export type ErrorContext = {
	err: Error;
	error: string;
	code?: string;
	errno?: number;
	sqlState?: string;
	sqlMessage?: string;
	stack?: string;
};

const sensitiveAssignmentPattern =
	/(\b(?:password|pass|token|cookie|authorization|csrf|secret|credential|session)\b\s*[:=]\s*)(?:(?:Bearer|Basic)\s+)?([^\s,;}\]]+)/gi;

/**
 * Redacts values from error text while retaining useful database diagnostics
 * such as error names, codes, SQL states, and unknown column names.
 */
export const sanitizeErrorText = (value: unknown): string =>
	String(value ?? "")
		.replace(sensitiveAssignmentPattern, "$1[REDACTED]")
		.replace(/\bBearer\s+[^\s,;]+/gi, "Bearer [REDACTED]")
		.replace(/Duplicate entry\s+(['"])[\s\S]*?\1/gi, "Duplicate entry '[REDACTED]'")
		.replace(
			/(?:[A-Za-z]:\\(?:[^\\\s]+\\)*|\/(?:Users|home|var|tmp|workspace)\/)[^\s"'`)]*/gi,
			"[PATH_REDACTED]"
		)
		.replace(
			/\b(?:VALUES|SET)\s*\([^)]*\)/gi,
			(match) => match.replace(/(['"])[\s\S]*?\1/g, "'[REDACTED]'")
		)
		.slice(0, 2000);

export type SanitizedErrorLog = {
	type: "Error";
	name: string;
	message: string;
	stack?: string;
	code?: string;
	errno?: number;
	sqlState?: string;
	sqlMessage?: string;
};

/**
 * Pino receives this safe, allow-listed shape for every raw error object.
 * Arbitrary nested properties (request data, credentials, SQL parameters, and
 * causes) are intentionally not copied.
 */
export const sanitizeErrorForLog = (value: unknown): SanitizedErrorLog => {
	const source = value as DatabaseErrorShape;
	const message = sanitizeErrorText(
		typeof source.message === "string" ? source.message : value instanceof Error ? value.message : String(value)
	);
	const stack = typeof source.stack === "string" ? sanitizeErrorText(source.stack) : undefined;
	const name = typeof source.name === "string" ? source.name : "Error";
	const code = typeof source.code === "string" ? source.code : undefined;
	const errno = typeof source.errno === "number" ? source.errno : undefined;
	const sqlState = typeof source.sqlState === "string" ? source.sqlState : undefined;
	const sqlMessage = typeof source.sqlMessage === "string"
		? sanitizeErrorText(source.sqlMessage)
		: undefined;

	return {
		type: "Error",
		name: sanitizeErrorText(name),
		message,
		...(stack ? { stack } : {}),
		...(code ? { code: sanitizeErrorText(code) } : {}),
		...(errno !== undefined ? { errno } : {}),
		...(sqlState ? { sqlState: sanitizeErrorText(sqlState) } : {}),
		...(sqlMessage ? { sqlMessage } : {}),
	};
};

/**
 * Keeps operational error logging useful without copying request data, SQL
 * parameters, credentials, cookies, or other sensitive values into logs.
 */
export const errorContext = (value: unknown): ErrorContext => {
	const safe = sanitizeErrorForLog(value);
	const error = new Error(safe.message);
	error.name = safe.name;
	if (safe.stack) error.stack = safe.stack;

	return {
		err: error,
		error: safe.message,
		...(safe.code ? { code: safe.code } : {}),
		...(safe.errno !== undefined ? { errno: safe.errno } : {}),
		...(safe.sqlState ? { sqlState: safe.sqlState } : {}),
		...(safe.sqlMessage ? { sqlMessage: safe.sqlMessage } : {}),
		...(safe.stack ? { stack: safe.stack } : {}),
	};
};
