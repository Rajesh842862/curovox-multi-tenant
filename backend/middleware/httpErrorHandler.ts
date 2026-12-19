import { ErrorRequestHandler } from "express";
import { logger } from "../config/logger";
import { apiError, developmentErrorCode } from "./apiError";

/**
 * Handles only errors that escape a route. Existing route-level responses are
 * preserved; unexpected failures receive a stable public message while the
 * structured logger retains sanitized diagnostics.
 */
export const httpErrorHandler: ErrorRequestHandler = (error, req, res, next) => {
	if (res.headersSent) {
		next(error);
		return;
	}

	const statusCode =
		typeof (error as { status?: unknown }).status === "number" &&
		(error as { status: number }).status >= 400 &&
		(error as { status: number }).status < 500
			? (error as { status: number }).status
			: 500;

	logger.error(
		{
			event: "unhandled_http_error",
			statusCode,
			method: req.method,
			path: req.path,
			err: error,
		},
		"Unhandled HTTP request error"
	);

	res.status(statusCode).json(apiError({
		code: developmentErrorCode(
			error,
			statusCode >= 500 ? "INTERNAL_SERVER_ERROR" : `HTTP_${statusCode}`
		),
		message: statusCode >= 500 ? "Internal server error." : "Request could not be completed.",
		error,
	}));
};
