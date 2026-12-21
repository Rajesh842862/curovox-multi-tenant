import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { ApartmentOutlined, PlusOutlined } from "@ant-design/icons";
import { Building2, CalendarDays, Eye, Hash, Mail, MapPin, Pencil, Phone, Power, UserCheck, Users } from "lucide-react";
import { Alert, App, Button, Card, Col, Descriptions, Form, Input, Modal, Row, Select, Space, Table, Typography } from "antd";
import { useSession } from "../context/SessionContext";
import { apiRequest, ApiError } from "../api/client";
import CurovoxStatusBadge from "../components/CurovoxStatusBadge";
import AdminSummaryCards from "../components/AdminSummaryCards";
import type { AdminClient, AdminClientListResponse, AdminStatus } from "../types/admin";

type Fields = { clientCode: string; clientName: string; email?: string; phoneNumber?: string; address?: string; status: AdminStatus };
type ClientMutation =
	| { url: string; method: "POST"; body: Fields }
	| { url: string; method: "PUT"; body: Omit<Fields, "clientCode" | "status"> }
	| { url: string; method: "PATCH"; body: { status: AdminStatus } };

function formatDate(value: string): string {
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(undefined, {
		dateStyle: "medium", timeStyle: "short",
	}).format(date);
}

export default function ClientsPage() {
	const queryClient = useQueryClient();
	const { notification } = App.useApp();
	const { clearSession } = useSession();
	const [search, setSearch] = useState("");
	const [status, setStatus] = useState("");
	const [page, setPage] = useState(1);
	const [editing, setEditing] = useState<AdminClient | null>(null);
	const [details, setDetails] = useState<AdminClient | null>(null);
	const [statusClient, setStatusClient] = useState<AdminClient | null>(null);
	const [formOpen, setFormOpen] = useState(false);
	const [form] = Form.useForm<Fields>();
	const query = useQuery({
		queryKey: ["clients", search, status, page],
		queryFn: () => apiRequest<AdminClientListResponse>(`/api/admin/clients?${new URLSearchParams({ search, status, page: String(page), pageSize: "10" })}`),
		retry: false,
	});
	const mutation = useMutation({
		mutationFn: ({ url, method, body }: ClientMutation) =>
			apiRequest(url, { method, body: JSON.stringify(body) }),
		onSuccess: async (_result, variables) => {
			const title = variables.method === "POST" ? "Client created successfully." :
				variables.method === "PUT" ? "Client updated successfully." :
				variables.body.status === "active" ? "Client activated successfully." : "Client deactivated successfully.";
			notification.success({ key: "client-operation", title, placement: "topRight", duration: 3, role: "status" });
			setFormOpen(false); setStatusClient(null);
			await queryClient.invalidateQueries({ queryKey: ["clients"] });
			await queryClient.invalidateQueries({ queryKey: ["dashboard"] });
		},
		onError: (error) => {
			if (error instanceof ApiError && error.field === "clientCode") form.setFields([{ name: "clientCode", errors: [error.message] }]);
			notification.error({ key: "client-operation", title: "Client operation failed.", description: error.message, placement: "topRight" });
		},
	});
	useEffect(() => {
		if ((query.error instanceof ApiError && query.error.status === 401) ||
			(mutation.error instanceof ApiError && mutation.error.status === 401)) clearSession();
	}, [clearSession, mutation.error, query.error]);
	const openForm = (client: AdminClient | null) => {
		setEditing(client); mutation.reset(); form.resetFields();
		form.setFieldsValue(client ? { ...client, email: client.email ?? "", phoneNumber: client.phoneNumber ?? "", address: client.address ?? "" } : { status: "active" });
		setFormOpen(true);
	};
	const submit = (values: Fields) => {
		if (mutation.isPending) return;
		const { clientCode, status: clientStatus, ...other } = values;
		if (editing) {
			mutation.mutate({ url: `/api/admin/clients/${editing.id}`, method: "PUT", body: other });
		} else {
			mutation.mutate({ url: "/api/admin/clients", method: "POST", body: { ...other, clientCode, status: clientStatus } });
		}
	};
	const cards = [
		{ label: "Total Clients", value: query.data?.summary?.totalClients, tone: "primary" },
		{ label: "Active Clients", value: query.data?.summary?.activeClients, tone: "success" },
		{ label: "Inactive Clients", value: query.data?.summary?.inactiveClients, tone: "warning" },
	];
	return <div className="admin-dashboard">
		<div className="clients-heading"><Typography.Title level={2}>Clients</Typography.Title>
			<Button type="primary" icon={<PlusOutlined />} onClick={() => openForm(null)}>Add Client</Button></div>
		{query.isError && <Alert type="error" showIcon message={query.error.message} />}
		<AdminSummaryCards cards={cards.map((card) => ({ ...card, icon: <ApartmentOutlined /> }))} loading={query.isLoading} xlSpan={8} />
		<Card title="Client Overview" className="admin-table-card" extra={<Space wrap>
			<Input.Search aria-label="Search clients" placeholder="Search clients" allowClear onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
			<Select aria-label="Filter by status" value={status} onChange={(value) => { setStatus(value); setPage(1); }}
				options={[{ value: "", label: "All statuses" }, { value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]} />
		</Space>}>
			<Table<AdminClient> rowKey="id" loading={query.isLoading} dataSource={query.data?.clients ?? []} scroll={{ x: 1000 }}
				pagination={{ current: page, total: query.data?.total ?? 0, pageSize: 10, onChange: setPage, showSizeChanger: false }}
				columns={[
					{ title: "Client Code", dataIndex: "clientCode" }, { title: "Client Name", dataIndex: "clientName" },
					{ title: "Email", dataIndex: "email", render: (value: string | null) => value || "—" },
					{ title: "Phone Number", dataIndex: "phoneNumber", render: (value: string | null) => value || "—" },
					{ title: "Status", dataIndex: "status", render: (value: AdminStatus) => <CurovoxStatusBadge status={value} /> },
					{ title: "Total Users", dataIndex: "totalUsers", align: "right" },
					{ title: "Actions", render: (_: unknown, client: AdminClient) => <Space>
						<Button className="curovox-action curovox-action-primary" icon={<Eye size={14} />} size="small" onClick={() => setDetails(client)}>View Details</Button>
						<Button className="curovox-action curovox-action-warning" icon={<Pencil size={14} />} size="small" onClick={() => openForm(client)}>Edit</Button>
						<Button className={`curovox-action curovox-action-${client.status === "active" ? "danger" : "success"}`} icon={<Power size={14} />} size="small" onClick={() => { mutation.reset(); setStatusClient(client); }}>{client.status === "active" ? "Deactivate" : "Activate"}</Button>
					</Space> },
				]} />
		</Card>
		<Modal className="client-form-modal" centered title={editing ? "Edit Client" : "Add Client"} open={formOpen} onCancel={() => setFormOpen(false)}
			onOk={() => form.submit()} confirmLoading={mutation.isPending} okText={editing ? "Save" : "Create"}>
			<Form form={form} layout="vertical" onFinish={submit} requiredMark={false}>
				<Form.Item name="clientCode" label="Client Code" rules={[{ required: true, whitespace: true, message: "Enter a client code." }, { max: 50 }]}><Input disabled={!!editing} maxLength={50} /></Form.Item>
				<Form.Item name="clientName" label="Client Name" rules={[{ required: true, whitespace: true, message: "Enter a client name." }, { max: 150 }]}><Input maxLength={150} /></Form.Item>
				<Form.Item name="email" label="Email" rules={[{ type: "email", message: "Enter a valid email address." }, { max: 255 }]}><Input maxLength={255} /></Form.Item>
				<Form.Item name="phoneNumber" label="Phone Number" rules={[{ max: 20 }]}><Input maxLength={20} /></Form.Item>
				<Form.Item name="address" label="Address"><Input.TextArea maxLength={65535} /></Form.Item>
				{!editing && <Form.Item name="status" label="Status"><Select options={[{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]} /></Form.Item>}
			</Form>
		</Modal>
		<Modal className="client-details-modal" title={<span className="client-details-title"><Building2 size={18} aria-hidden="true" /> Client Details</span>}
			centered destroyOnHidden width={640} open={!!details} onCancel={() => setDetails(null)} footer={<Button onClick={() => setDetails(null)}>Close</Button>}>
			{details && <div className="client-details-content">
				<div className="client-details-identity">
					<span className="client-details-identity-icon"><Building2 size={24} aria-hidden="true" /></span>
					<div className="client-details-identity-text"><strong>{details.clientName}</strong><span>{details.clientCode}</span></div>
					<CurovoxStatusBadge status={details.status} />
				</div>
				<Row gutter={[12, 12]} className="client-details-summary">
					{[{ label: "Total Users", value: details.totalUsers, icon: <Users size={20} />, tone: "primary" },
						{ label: "Active Users", value: details.activeUsers, icon: <UserCheck size={20} />, tone: "success" }].map((item) =>
						<Col span={12} key={item.label}><Card className={`admin-stat-card admin-stat-${item.tone}`}>
							<div className="admin-stat-content"><span className="admin-stat-icon" aria-hidden="true">{item.icon}</span>
								<div><div className="admin-stat-title">{item.label}</div><strong className="admin-stat-value">{item.value}</strong></div>
							</div></Card></Col>)}
				</Row>
				<Typography.Title level={5}>Client Information</Typography.Title>
				<Descriptions bordered size="small" column={1} items={[
					{ key: "code", label: <><Hash /> Client Code</>, children: details.clientCode },
					{ key: "name", label: <><Building2 /> Client Name</>, children: details.clientName },
					{ key: "email", label: <><Mail /> Email</>, children: details.email || "—" },
					{ key: "phone", label: <><Phone /> Phone Number</>, children: details.phoneNumber || "—" },
					{ key: "address", label: <><MapPin /> Address</>, children: details.address || "—" },
				]} />
				<Typography.Title level={5}>Record Information</Typography.Title>
				<Descriptions bordered size="small" column={1} items={[
					{ key: "created", label: <><CalendarDays /> Created At</>, children: formatDate(details.createdAt) },
					{ key: "updated", label: <><CalendarDays /> Updated At</>, children: formatDate(details.updatedAt) },
				]} />
			</div>}
		</Modal>
		<Modal title={statusClient?.status === "active" ? "Deactivate Client" : "Activate Client"} open={!!statusClient}
			onCancel={() => setStatusClient(null)} confirmLoading={mutation.isPending} onOk={() => statusClient && !mutation.isPending && mutation.mutate({
				url: `/api/admin/clients/${statusClient.id}/status`, method: "PATCH",
				body: { status: statusClient.status === "active" ? "inactive" : "active" },
			})}>
			<p>{statusClient?.status === "active" ? "Users will be signed out, connected sessions disconnected, and new logins blocked. Existing records remain unchanged." : "Active users may sign in again. Revoked sessions and inactive users remain unchanged."}</p>
		</Modal>
	</div>;
}
