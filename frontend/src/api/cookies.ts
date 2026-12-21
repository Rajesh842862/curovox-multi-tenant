export const readCookie = (name: string): string | undefined => {
	for (const part of document.cookie.split(";")) {
		const trimmed = part.trim();
		const separator = trimmed.indexOf("=");
		if (separator <= 0 || trimmed.slice(0, separator) !== name) continue;
		try {
			return decodeURIComponent(trimmed.slice(separator + 1));
		} catch {
			return undefined;
		}
	}

	return undefined;
};
