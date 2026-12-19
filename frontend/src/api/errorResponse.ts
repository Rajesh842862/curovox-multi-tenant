export type ResponseError = Error & { status?: number };

type ErrorPayload = {
	message?: unknown;
};

export const readResponseError = async (
	response: Response,
	fallback: string
): Promise<ResponseError> => {
	let payload: ErrorPayload | null = null;
	try {
		payload = await response.json() as ErrorPayload;
	} catch {
		// Proxies and server failures may return HTML or an empty body.
	}

	const error = new Error(
		typeof payload?.message === "string" && payload.message.trim()
			? payload.message
			: fallback
	) as ResponseError;
	error.status = response.status;
	return error;
};

export const requestErrorMessage = (error: unknown, fallback: string): string =>
	error instanceof Error && error.message.trim() ? error.message : fallback;
