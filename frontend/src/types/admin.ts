export type AdminStatus = "active" | "inactive";
export type ResetPermission = "allowed" | "blocked";

export interface AdminClient {
	id: number;
	clientCode: string;
	clientName: string;
	email: string | null;
	phoneNumber: string | null;
	address: string | null;
	status: AdminStatus;
	totalUsers: number;
	activeUsers: number;
	createdAt: string;
	updatedAt: string;
}

export interface AdminClientListResponse {
	clients: AdminClient[];
	total: number;
	summary: {
		totalClients: number;
		activeClients: number;
		inactiveClients: number;
	};
}

export interface AdminUser {
	id: number;
	name: string;
	email: string;
	clientId: number;
	clientCode: string;
	clientName: string;
	resetPermission: ResetPermission;
	status: AdminStatus;
	online: boolean;
	createdAt: string;
	updatedAt: string;
}

export interface AdminUserListResponse {
	users: AdminUser[];
	total: number;
	summary: {
		totalUsers: number;
		activeUsers: number;
		inactiveUsers: number;
		onlineUsers: number;
	};
}

export interface AdminClientOption {
	id: number;
	clientCode: string;
	clientName: string;
}

export type UnknownEventClassification = "missing" | "invalid" | "inactive";

export interface UnknownEvent {
	sno: number;
	clientCode: string | null;
	room: string;
	floor: string;
	callType: string;
	deviceType: string;
	cardNumber: string;
	location: string;
	tower: string;
	placeType: string;
	attended: string;
	date: string;
	time: string;
	timeOfDb: string;
	employeeNumber: string;
	employeeName: string;
	designation: string;
	classification: UnknownEventClassification;
	matchedClientName: string | null;
	matchedClientStatus: "inactive" | null;
}

export interface UnknownEventListResponse {
	events: UnknownEvent[];
	total: number;
	summary: {
		total: number;
		missing: number;
		invalid: number;
		inactive: number;
	};
}
