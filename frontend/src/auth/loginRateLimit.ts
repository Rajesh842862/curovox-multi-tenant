export const LOGIN_RATE_LIMIT_STORAGE_KEY = "curovox-login-rate-limit-expires-at";

export const readLoginRateLimitExpiry = (): number | null => {
	try {
		const value = Number(localStorage.getItem(LOGIN_RATE_LIMIT_STORAGE_KEY));
		if (Number.isFinite(value) && value > Date.now()) return value;
		localStorage.removeItem(LOGIN_RATE_LIMIT_STORAGE_KEY);
	} catch {
		// Storage can be unavailable in a restricted browser context. The
		// in-memory countdown still protects the current page.
	}
	return null;
};

export const saveLoginRateLimitExpiry = (expiresAt: number): void => {
	try {
		localStorage.setItem(LOGIN_RATE_LIMIT_STORAGE_KEY, String(expiresAt));
	} catch {
		// The backend remains authoritative if browser storage is unavailable.
	}
};

export const clearLoginRateLimitExpiry = (): void => {
	try {
		localStorage.removeItem(LOGIN_RATE_LIMIT_STORAGE_KEY);
	} catch {
		// Ignore storage restrictions; the local React state is still cleared.
	}
};

export const retryAfterToExpiry = (retryAfter: string | null, now = Date.now()): number | null => {
	if (!retryAfter) return null;
	const seconds = Number(retryAfter);
	if (Number.isFinite(seconds)) return now + Math.max(0, Math.ceil(seconds * 1000));
	const absoluteTime = Date.parse(retryAfter);
	return Number.isFinite(absoluteTime) ? absoluteTime : null;
};
