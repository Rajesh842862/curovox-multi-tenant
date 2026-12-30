import pino from "pino";
import { environment } from "./environment";
import { sanitizeErrorForLog } from "./errorContext";

export const logger = pino({
	level: environment.LOG_LEVEL,
	redact: [
		"req.headers.cookie",
		"req.headers.authorization",
		"req.headers['x-csrf-token']",
		"req.body",
		"req.query.password",
		"req.query.token",
		"req.query.session",
	],
	serializers: {
		err: sanitizeErrorForLog,
	},
	...(environment.LOG_PRETTY
		? { transport: { target: "pino-pretty", options: { colorize: true,translateTime: "SYS:yyyy-mm-dd hh:MM:ss TT",timezone: "Asia/Kolkata", } } }
		: {}),
});
