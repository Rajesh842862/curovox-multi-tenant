import { Pool, RowDataPacket } from "mysql2/promise";
import { AuthenticatedIdentity } from "../auth/auth.types";

interface ClientRow extends RowDataPacket {
	id: number;
	client_code: string;
	client_name: string;
	status: "active" | "inactive";
}

export interface AuthorizedReportClient {
	id: number;
	clientCode: string;
	clientName: string;
}

export type ReportAccessResult =
	| { client: AuthorizedReportClient }
	| { status: 400 | 403 | 404; code: string; message: string };

interface ReportRequestLike {
	authenticatedIdentity?: AuthenticatedIdentity;
	query: { clientId?: string };
}

export async function resolveReportClient(
	req: ReportRequestLike,
	pool: Pool
): Promise<ReportAccessResult> {
	const identity = req.authenticatedIdentity;
	if (!identity) return { status: 403, code: "REPORT_AUTH_REQUIRED", message: "Authenticated identity required." };

	const requestedValue = typeof req.query.clientId === "string" ? req.query.clientId : "";
	if (identity.role === "user") {
		if (!identity.clientId) return { status: 403, code: "REPORT_CLIENT_UNASSIGNED", message: "No authorized client is assigned." };
		if (requestedValue && requestedValue !== String(identity.clientId)) {
			return { status: 403, code: "REPORT_SCOPE_FORBIDDEN", message: "Client User report scope cannot be changed." };
		}
	} else {
		if (!/^[1-9]\d*$/.test(requestedValue)) {
			return { status: 400, code: "REPORT_CLIENT_REQUIRED", message: "An active client selection is required." };
		}
	}

	const clientId = identity.role === "user" ? identity.clientId! : Number(requestedValue);
	if (!Number.isSafeInteger(clientId) || clientId < 1) {
		return { status: 400, code: "REPORT_CLIENT_INVALID", message: "Invalid client selection." };
	}

	const [rows] = await pool.execute<ClientRow[]>(
		"SELECT id, client_code, client_name, status FROM clients WHERE id = ? LIMIT 1",
		[clientId]
	);
	const client = rows[0];
	if (!client) return { status: 404, code: "REPORT_CLIENT_NOT_FOUND", message: "Client not found." };
	if (client.status !== "active") return { status: 403, code: "REPORT_CLIENT_INACTIVE", message: "Reports are available only for active clients." };

	return {
		client: { id: client.id, clientCode: client.client_code, clientName: client.client_name },
	};
}
