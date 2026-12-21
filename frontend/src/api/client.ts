import { readCookie } from "./cookies";
import { frontendEnvironment } from "../config/environment";

export type ApiErrorKind =
	| "authentication"
	| "authorization"
	| "rate_limit"
	| "validation"
	| "server"
	| "network"
	| "timeout"
	| "aborted"
	| "malformed_response";

export class ApiError extends Error {
	readonly status?: number;
	readonly code?: string;
	readonly kind: ApiErrorKind;
	readonly retryAfter?: string | null;
	readonly field?: string;
	readonly issues?: { path: (string | number)[]; message: string }[];

	constructor(
		message: string,
		options: {
			kind: ApiErrorKind;
			status?: number;
			code?: string;
			retryAfter?: string | null;
			field?: string;
			issues?: { path: (string | number)[]; message: string }[];
		},
	) {
		super(message);
		this.name = "ApiError";
		this.kind = options.kind;
		this.status = options.status;
		this.code = options.code;
		this.retryAfter = options.retryAfter;
		this.field = options.field;
		this.issues = options.issues;
	}
}

export type ApiRequestOptions = RequestInit & {
	timeoutMs?: number;
};

const apiUrl = (path: string): string => {
	const baseUrl = frontendEnvironment.serverAppUrl;
	const normalizedPath = path.startsWith("/") ? path : `/${path}`;
	return baseUrl ? `${baseUrl.replace(/\/+$/, "")}${normalizedPath}` : normalizedPath;
};

const errorKindForStatus = (status: number): ApiErrorKind => {
	if (status === 401) return "authentication";
	if (status === 403) return "authorization";
	if (status === 429) return "rate_limit";
	if (status >= 500) return "server";
	return "validation";
};

const readPayload = async (response: Response): Promise<{
	message?: unknown;
	code?: unknown;
	field?: unknown;
	issues?: unknown;
}> => {
	try {
		return await response.json() as {
			message?: unknown;
			code?: unknown;
			field?: unknown;
			issues?: unknown;
		};
	} catch {
		return {};
	}
};

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<T> {
	const { timeoutMs = 15000, signal: externalSignal, ...requestInit } = options;
	const controller = new AbortController();
	let timedOut = false;
	const abortFromCaller = (): void => controller.abort();
	if (externalSignal) {
		if (externalSignal.aborted) controller.abort();
		else externalSignal.addEventListener("abort", abortFromCaller, { once: true });
	}
	const timeout = window.setTimeout(() => {
		timedOut = true;
		controller.abort();
	}, timeoutMs);

	try {
		const method = (requestInit.method ?? "GET").toUpperCase();
		const headers = new Headers(requestInit.headers);
		if (requestInit.body && !(requestInit.body instanceof FormData) && !headers.has("Content-Type")) {
			headers.set("Content-Type", "application/json");
		}
		if (!["GET", "HEAD", "OPTIONS"].includes(method) && !headers.has("x-csrf-token")) {
			const csrf = readCookie("curovox_csrf");
			if (csrf) headers.set("x-csrf-token", csrf);
		}

		const response = await fetch(apiUrl(path), {
			...requestInit,
			credentials: "include",
			headers,
			signal: controller.signal,
		});
		const payload = await readPayload(response);
		if (!response.ok) {
			const message = typeof payload.message === "string" && payload.message.trim()
				? payload.message
				: "The request could not be completed.";
			throw new ApiError(message, {
				kind: errorKindForStatus(response.status),
				status: response.status,
				code: typeof payload.code === "string" ? payload.code : undefined,
				retryAfter: response.headers.get("Retry-After"),
				field: typeof payload.field === "string" ? payload.field : undefined,
				issues: Array.isArray(payload.issues) ? payload.issues as ApiError["issues"] : undefined,
			});
		}

		if (response.status === 204) return undefined as T;
		if (Object.keys(payload).length === 0 && response.headers.get("Content-Type")?.includes("application/json") === false) {
			throw new ApiError("The server returned an invalid response.", { kind: "malformed_response" });
		}
		return payload as T;
	} catch (error) {
		if (error instanceof ApiError) throw error;
		if (error instanceof DOMException && error.name === "AbortError") {
			throw new ApiError(
				timedOut ? "The request timed out." : "The request was cancelled.",
				{ kind: timedOut ? "timeout" : "aborted" },
			);
		}
		throw new ApiError("The service is temporarily unavailable.", { kind: "network" });
	} finally {
		window.clearTimeout(timeout);
		externalSignal?.removeEventListener("abort", abortFromCaller);
	}
}
