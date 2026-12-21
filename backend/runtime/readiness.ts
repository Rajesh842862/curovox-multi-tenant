export interface RuntimeReadinessInputs {
	databaseConnectionReady: boolean;
	databaseSchemaReady: boolean;
	tenantMonitoringReady: boolean;
	tenantPollingReady: boolean;
	shuttingDown: boolean;
}

export const isRuntimeReady = ({
	databaseConnectionReady,
	databaseSchemaReady,
	tenantMonitoringReady,
	tenantPollingReady,
	shuttingDown,
}: RuntimeReadinessInputs): boolean =>
	databaseConnectionReady &&
	databaseSchemaReady &&
	tenantMonitoringReady &&
	tenantPollingReady &&
	!shuttingDown;
