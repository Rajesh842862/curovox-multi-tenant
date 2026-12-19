import type { AuthenticatedIdentity } from "../types";

export const getLoginPath = (identity: Pick<AuthenticatedIdentity, "role"> | null): string =>
	identity?.role === "super_admin" ? "/super-admin" : "/login";
