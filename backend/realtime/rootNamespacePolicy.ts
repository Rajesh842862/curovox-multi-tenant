export const ROOT_NAMESPACE_REJECTION_MESSAGE =
	"Tenant monitoring is unavailable until isolation is enabled.";

export type RootNamespaceNext = (error?: Error) => void;

/**
 * The default Socket.IO namespace is intentionally not a supported monitoring
 * boundary. Authentication is still attempted so invalid sessions fail closed
 * as unauthorized, while authenticated root clients receive the explicit
 * isolation rejection.
 */
export const rejectRootNamespace = async (
	authenticate: () => Promise<unknown>,
	next: RootNamespaceNext,
): Promise<void> => {
	try {
		const identity = await authenticate();
		if (!identity) {
			next(new Error("Unauthorized"));
			return;
		}
		next(new Error(ROOT_NAMESPACE_REJECTION_MESSAGE));
	} catch {
		next(new Error("Unauthorized"));
	}
};
