import { createContext, useContext } from "react";
import type { AuthenticatedIdentity } from "../types";

export interface SessionContextValue {
	expiresAt: Date | null;
	identity: AuthenticatedIdentity | null;
	authLoading: boolean;
	sessionRestoreError: string | null;
	sessionEnded: boolean;
	setSessionExpiry: (expiresAt: string | Date) => void;
	setIdentity: (identity: AuthenticatedIdentity | null) => void;
	clearSession: () => void;
	login: (input: {
		mode: "super_admin" | "client";
		email: string;
		password: string;
		clientCode?: string;
	}) => Promise<void>;
	logout: () => Promise<void>;
}

export const SessionContext = createContext<SessionContextValue | null>(null);

export const useSession = (): SessionContextValue => {
	const context = useContext(SessionContext);
	if (!context) throw new Error("useSession must be used inside SessionProvider.");
	return context;
};
