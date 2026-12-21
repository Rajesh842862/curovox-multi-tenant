import { Server } from "socket.io";
import { SessionRepository } from "../session/session.types";
import { TenantMonitoringEngine } from "../service/tenantMonitoringEngine";
import { createRuntimeLifecycle } from "./lifecycle";

export interface CreateRuntimeOptions {
	io: Server;
	sessions: SessionRepository;
	engine: TenantMonitoringEngine;
	pollIntervalMs: number;
	sessionValidationIntervalMs: number;
	isShuttingDown(): boolean;
	onTenantAudioRecovery(clientId?: number): void;
	onTenantPollingReady(ready: boolean): void;
	onDatabaseConnectionReady(ready: boolean): void;
}

export function createRuntime(options: CreateRuntimeOptions) {
	const lifecycle = createRuntimeLifecycle(options);
	return {
		start: lifecycle.startTenantPolling,
		dispose: lifecycle.dispose,
	};
}
