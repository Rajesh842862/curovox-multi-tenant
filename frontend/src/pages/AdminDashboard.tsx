import { TeamOutlined, WarningOutlined, ApartmentOutlined } from "@ant-design/icons";
import { Alert, Card, Col, Empty, Input, Row, Skeleton, Table, Typography } from "antd";
import CurovoxStatusBadge from "../components/CurovoxStatusBadge";
import { useEffect, useState } from "react";

interface DashboardClient {
	id: number;
	clientCode: string;
	clientName: string;
	status: "active" | "inactive";
	totalUsers: number;
	activeUsers: number;
}

interface DashboardPayload {
	summary: {
		totalClients: number;
		activeClients: number;
		totalUsers: number;
		unknownEvents: number;
	};
	clients: DashboardClient[];
}

const cards = [
	{ key: "totalClients", label: "Total Clients", icon: <ApartmentOutlined />, tone: "primary" },
	{ key: "activeClients", label: "Active Clients", icon: <ApartmentOutlined />, tone: "success" },
	{ key: "totalUsers", label: "Total Users", icon: <TeamOutlined />, tone: "purple" },
	{ key: "unknownEvents", label: "Unknown Events", icon: <WarningOutlined />, tone: "warning" },
] as const;

export default function AdminDashboard() {
	const [data, setData] = useState<DashboardPayload | null>(null);
	const [error, setError] = useState("");
	const [loading, setLoading] = useState(true);
	const [search, setSearch] = useState("");

	useEffect(() => {
		let cancelled = false;
		void fetch("/api/admin/dashboard", { credentials: "include" })
			.then(async (response) => {
				const payload = await response.json() as DashboardPayload & { message?: string };
				if (!response.ok) throw new Error(payload.message ?? "Unable to load dashboard data.");
				return payload;
			})
			.then((payload) => {
				if (!cancelled) setData(payload);
			})
			.catch((dashboardError) => {
				if (!cancelled) setError(dashboardError instanceof Error ? dashboardError.message : "Unable to load dashboard data.");
			})
			.finally(() => {
				if (!cancelled) setLoading(false);
			});
		return () => {
			cancelled = true;
		};
	}, []);

	const filteredClients = data?.clients.filter((client) =>
		`${client.clientCode} ${client.clientName}`.toLowerCase().includes(search.toLowerCase())
	) ?? [];

	return (
		<div className="admin-dashboard">
			<div className="admin-page-heading">
				<Typography.Title level={2}>Dashboard</Typography.Title>
			</div>
			{error && <Alert type="error" showIcon message={error} />}
			<Row gutter={[16, 16]} className="admin-stat-grid">
				{cards.map((card) => (
					<Col xs={24} sm={12} xl={6} key={card.key}>
						<Card className={`admin-stat-card admin-stat-${card.tone}`}>
							{loading ? <Skeleton active paragraph={{ rows: 1 }} /> : (
								<div className="admin-stat-content">
									<span className="admin-stat-icon" aria-hidden="true">{card.icon}</span>
									<div><div className="admin-stat-title">{card.label}</div>
										<strong className="admin-stat-value">{data?.summary[card.key] ?? 0}</strong>
									</div>
								</div>
							)}
						</Card>
					</Col>
				))}
			</Row>
			<Card
				title="Client Overview"
				extra={<Input.Search allowClear aria-label="Search clients" placeholder="Search clients" onChange={(event) => setSearch(event.target.value)} />}
				className="admin-table-card"
			>
				{loading ? <Skeleton active paragraph={{ rows: 5 }} /> : (
					<Table<DashboardClient>
						rowKey="id"
						dataSource={filteredClients}
						locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE}
							description={search ? "No matching clients" : "No clients available"} /> }}
						scroll={{ x: 620 }}
						pagination={{ pageSize: 8, hideOnSinglePage: true }}
						columns={[
							{ title: "Client Code", dataIndex: "clientCode", key: "clientCode" },
							{ title: "Client Name", dataIndex: "clientName", key: "clientName" },
							{ title: "Status", dataIndex: "status", key: "status", render: (status: DashboardClient["status"]) => <CurovoxStatusBadge status={status} /> },
							{ title: "Total Users", dataIndex: "totalUsers", key: "totalUsers", align: "right" as const },
							{ title: "Active Users", dataIndex: "activeUsers", key: "activeUsers", align: "right" as const },
						]}
					/>
				)}
			</Card>
		</div>
	);
}
