import { environment } from "../config/environment";
import { sanitizeErrorText } from "../config/errorContext";

type ErrorLike = {
	code?: unknown;
	message?: unknown;
};

export type ApiErrorOptions = {
	code: string;
	message: string;
	error?: unknown;
};

const safeCode = (value: unknown): string | undefined =>
	typeof value === "string" && /^[A-Z][A-Z0-9_]*$/.test(value) ? value : undefined;

const sanitizedTechnicalMessage = (value: unknown): string => {
	return sanitizeErrorText(value instanceof Error ? value.message : value);
};

export const apiError = ({ code, message, error }: ApiErrorOptions) => ({
	success: false as const,
	code,
	message,
	...(environment.NODE_ENV === "development" && error !== undefined
		? { error: sanitizedTechnicalMessage(error) }
		: {}),
});

export const developmentErrorCode = (error: unknown, fallback: string): string => {
	const candidate = safeCode((error as ErrorLike | null)?.code);
	return environment.NODE_ENV === "development" && candidate ? candidate : fallback;
};
