import { useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { Alert, Card, Empty, Select, Skeleton, Typography } from "antd";
import { useSession } from "../context/SessionContext";
import useTheme from "../context/Theme/useTheme";
import TodayCounts from "../components/TodayCounts";
import WeeklyChart from "../components/WeeklyChart";
import type { WeeklyReportResponse } from "../types";
import { frontendEnvironment } from "../config/environment";

type Client = { id: number; clientCode: string; clientName: string; status: "active" | "inactive" };
type ClientPayload = { clients: Client[] };
type ReportPayload = WeeklyReportResponse & { client: { id: number; clientCode: string; clientName: string } };

async function request<T>(url: string): Promise<T> {
	const response = await fetch(url, { credentials: "include" });
	const payload = await response.json() as { message?: string };
	if (!response.ok) throw new Error(payload.message ?? "Unable to load reporting data.");
	return payload as T;
}

export default function ReportsOverviewPage() {
	const { identity, clearSession } = useSession();
	const { theme } = useTheme();
	const [params, setParams] = useSearchParams();
	const selectedClientId = identity?.role === "super_admin" ? params.get("clientId") ?? "" : "";
	const clients = useQuery({
		queryKey: ["reporting-clients"],
		queryFn: () => request<ClientPayload>("/api/admin/clients?status=active&page=1&pageSize=100"),
		enabled: identity?.role === "super_admin",
		staleTime: 30_000,
		refetchInterval: frontendEnvironment.refreshIntervalMs,
		refetchOnWindowFocus: true,
		retry: false,
	});
	const reportUrl = identity?.role === "super_admin"
		? selectedClientId ? `/api/weekly/report?clientId=${encodeURIComponent(selectedClientId)}` : ""
		: "/api/weekly/report";
	const report = useQuery({
		queryKey: ["weekly-report", identity?.role, selectedClientId],
		queryFn: () => request<ReportPayload>(reportUrl),
		enabled: Boolean(reportUrl),
		refetchInterval: frontendEnvironment.refreshIntervalMs,
		refetchOnWindowFocus: true,
		retry: false,
	});
	useEffect(() => {
		if ((report.error || clients.error)?.message.includes("Authentication")) clearSession();
	}, [clearSession, clients.error, report.error]);
	const reportPath = identity?.role === "super_admin"
		? `/admin/reports/form?clientId=${encodeURIComponent(selectedClientId)}`
		: "/form";

	return <div className="reporting-overview admin-dashboard">
		<div className="admin-page-heading reporting-heading">
			<Typography.Title level={2}>Today&apos;s Call Summary</Typography.Title>
			<p>Review tenant-scoped call activity and the rolling seven-day summary.</p>
		</div>
		{identity?.role === "super_admin" && <Card className="report-client-selector">
			<label htmlFor="report-client-select">Reporting client</label>
			<Select id="report-client-select" aria-label="Reporting client" placeholder="Select an active client"
				loading={clients.isLoading} value={selectedClientId || undefined}
				onChange={(value: string) => { setParams(value ? { clientId: value } : {}); }}
				options={clients.data?.clients.map((client) => ({ value: String(client.id), label: `${client.clientCode} — ${client.clientName}` })) ?? []} />
		</Card>}
		{(clients.isError || report.isError) && <Alert type="error" showIcon message={(clients.error ?? report.error)?.message} />}
		{identity?.role === "super_admin" && !selectedClientId ? <Card className="report-selection-required"><Empty description="Select an active client to view reports." /></Card> :
			report.isLoading ? <Card className="report-loading-card"><Skeleton active paragraph={{ rows: 4 }} /></Card> :
				report.data ? <><TodayCounts data={report.data} className="reporting-count-grid" /><WeeklyChart graphData={report.data} theme={theme} reportPath={reportPath} /></> :
					<Card className="report-selection-required"><Empty description="No reporting data is available." /></Card>}
	</div>;
}
