import { useEffect, useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { PlusOutlined } from "@ant-design/icons";
import { Building2, CalendarDays, ChevronDown, Eye, KeyRound, LogOut, Mail, MoreHorizontal, Pencil, Power, Shield, UserCheck, UserRound, Users } from "lucide-react";
import { Alert, App, Avatar, Button, Card, Col, Descriptions, Dropdown, Form, Input, Modal, Row, Select, Space, Table, Tag, Typography } from "antd";
import CurovoxStatusBadge from "../components/CurovoxStatusBadge";
import { useSession } from "../context/SessionContext";

type Status = "active" | "inactive";
type Permission = "allowed" | "blocked";
type User = {
	id: number; name: string; email: string; clientId: number; clientCode: string; clientName: string;
	resetPermission: Permission; status: Status; online: boolean; createdAt: string; updatedAt: string;
};
type UserList = {
	users: User[]; total: number;
	summary: { totalUsers: number; activeUsers: number; inactiveUsers: number; onlineUsers: number };
};
type ClientOption = { id: number; clientCode: string; clientName: string };
type UserFields = { clientId: number; name: string; email: string; password?: string; confirmPassword?: string; resetPermission: Permission; status: Status };
type PasswordFields = { password: string; confirmPassword: string };
type Change = { kind: "create" | "edit" | "status" | "password" | "logout"; id?: number; body: object };

class UserRequestError extends Error {
	constructor(message: string, readonly status: number, readonly field?: string, readonly issues?: { path: (string | number)[]; message: string }[]) { super(message); }
}

async function request<T>(url: string, init?: RequestInit): Promise<T> {
	const csrf = document.cookie.split("; ").find((part) => part.startsWith("curovox_csrf="))?.slice("curovox_csrf=".length);
	const response = await fetch(url, {
		credentials: "include", ...init,
		headers: { ...(init?.body ? { "Content-Type": "application/json" } : {}), ...(csrf ? { "x-csrf-token": decodeURIComponent(csrf) } : {}), ...init?.headers },
	});
	if (response.status === 401) window.dispatchEvent(new Event("curovox:session-ended"));
	const data = await response.json() as { message?: string; field?: string; issues?: { path: (string | number)[]; message: string }[] };
	if (!response.ok) throw new UserRequestError(data.message ?? "Unable to complete the request.", response.status, data.field, data.issues);
	return data as T;
}

function initials(name: string) {
	return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase()).join("");
}
function formatDate(value: string) {
	const date = new Date(value);
	return Number.isNaN(date.getTime()) ? value : new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(date);
}
function passwordRule(_: unknown, value: string | undefined) {
	if (!value || Array.from(value).length < 12) return Promise.reject(new Error("Password must contain at least 12 characters."));
	if (new TextEncoder().encode(value).length > 72) return Promise.reject(new Error("Password must not exceed 72 UTF-8 bytes."));
	return Promise.resolve();
}
function Indicator({ label, tone }: { label: string; tone: "allowed" | "blocked" | "online" | "offline" }) {
	return <Tag className={`curovox-status curovox-status-${tone}`}><span className="curovox-status-dot" aria-hidden="true" />{label}</Tag>;
}

export default function UsersPage() {
	const queryClient = useQueryClient();
	const { notification } = App.useApp();
	const { clearSession } = useSession();
	const [search, setSearch] = useState("");
	const [clientId, setClientId] = useState("");
	const [status, setStatus] = useState("");
	const [permission, setPermission] = useState("");
	const [presence, setPresence] = useState("");
	const [page, setPage] = useState(1);
	const [editing, setEditing] = useState<User | null>(null);
	const [details, setDetails] = useState<User | null>(null);
	const [formOpen, setFormOpen] = useState(false);
	const [passwordUser, setPasswordUser] = useState<User | null>(null);
	const [logoutUser, setLogoutUser] = useState<User | null>(null);
	const [statusChange, setStatusChange] = useState<{ user: User; status: Status; fields?: UserFields } | null>(null);
	const [form] = Form.useForm<UserFields>();
	const [passwordForm] = Form.useForm<PasswordFields>();
	const query = useQuery({
		queryKey: ["users", search, clientId, status, permission, presence, page],
		queryFn: () => request<UserList>(`/api/admin/users?${new URLSearchParams({ search, clientId, status, permission, presence, page: String(page), pageSize: "10" })}`),
		retry: false,
	});
	const clients = useQuery({
		queryKey: ["user-clients"],
		queryFn: () => request<{ clients: ClientOption[] }>("/api/admin/users/clients"),
		retry: false,
	});
	const filterClients = useQuery({
		queryKey: ["user-clients", "all"],
		queryFn: () => request<{ clients: ClientOption[] }>("/api/admin/users/clients?all=true"),
		retry: false,
	});
	const detailsQuery = useQuery({
		queryKey: ["users", "detail", details?.id],
		queryFn: () => request<{ user: User }>(`/api/admin/users/${details!.id}`),
		enabled: !!details,
		retry: false,
	});
	const mutation = useMutation({
		mutationFn: ({ kind, id, body }: Change) => {
			const suffix = kind === "create" ? "" : kind === "edit" ? `/${id}` :
				kind === "password" ? `/${id}/password` : kind === "logout" ? `/${id}/force-logout` : `/${id}/status`;
			return request(`/api/admin/users${suffix}`, { method: kind === "edit" ? "PUT" : kind === "status" ? "PATCH" : "POST", body: JSON.stringify(body) });
		},
		onSuccess: async (_data, change) => {
			const title = change.kind === "create" ? "User created successfully." : change.kind === "edit" ? "User updated successfully." :
				change.kind === "password" ? "Password reset successfully." : change.kind === "logout" ? "User sessions revoked." :
				(change.body as { status: Status }).status === "active" ? "User activated successfully." : "User deactivated successfully.";
			notification.success({ key: "user-operation", title, placement: "topRight", duration: 3, role: "status" });
			setFormOpen(false); setPasswordUser(null); setLogoutUser(null); setStatusChange(null);
			form.resetFields(); passwordForm.resetFields();
			await Promise.all(["users", "clients", "dashboard"].map((key) => queryClient.invalidateQueries({ queryKey: [key] })));
		},
		onError: (error, change) => {
			if (error instanceof UserRequestError) {
				const errors = error.issues?.filter((issue) => issue.path.length === 1)
					.map((issue) => ({ name: String(issue.path[0]), errors: [issue.message] })) ?? [];
				if (error.field) errors.push({ name: error.field, errors: [error.message] });
				if (change.kind === "password") {
					for (const item of errors) if (item.name === "password" || item.name === "confirmPassword") {
						passwordForm.setFields([{ name: item.name, errors: item.errors }]);
					}
				} else {
					for (const item of errors) if (["clientId", "name", "email", "password", "confirmPassword", "resetPermission", "status"].includes(item.name)) {
						form.setFields([{ name: item.name as keyof UserFields, errors: item.errors }]);
					}
				}
			}
			notification.error({ key: "user-operation", title: "User operation failed.", description: error.message, placement: "topRight" });
		},
	});
	useEffect(() => {
		if ([query.error, clients.error, filterClients.error, detailsQuery.error, mutation.error].some((error) => error instanceof UserRequestError && error.status === 401)) clearSession();
	}, [query.error, clients.error, filterClients.error, detailsQuery.error, mutation.error, clearSession]);

	const openForm = (user: User | null) => {
		setEditing(user); mutation.reset(); form.resetFields();
		form.setFieldsValue(user ? { ...user } : { resetPermission: "blocked", status: "active" });
		setFormOpen(true);
	};
	const submit = (fields: UserFields) => {
		if (mutation.isPending) return;
		if (editing && fields.status !== editing.status) {
			setStatusChange({ user: editing, status: fields.status, fields }); return;
		}
		if (editing) mutation.mutate({ kind: "edit", id: editing.id, body: { name: fields.name, email: fields.email, resetPermission: fields.resetPermission } });
		else mutation.mutate({ kind: "create", body: fields });
	};
	const cards = [
		{ label: "Total Users", value: query.data?.summary.totalUsers, tone: "primary" },
		{ label: "Active Users", value: query.data?.summary.activeUsers, tone: "success" },
		{ label: "Inactive Users", value: query.data?.summary.inactiveUsers, tone: "warning" },
		{ label: "Online Users", value: query.data?.summary.onlineUsers, tone: "purple" },
	];
	const clientOptions = clients.data?.clients.map((client) => ({ value: client.id, label: `${client.clientCode} — ${client.clientName}` })) ?? [];
	const filterClientOptions = filterClients.data?.clients.map((client) => ({ value: String(client.id), label: `${client.clientCode} — ${client.clientName}` })) ?? [];
	const detailUser = detailsQuery.data?.user ?? details;
	return <div className="admin-dashboard">
		<div className="clients-heading"><Typography.Title level={2}>User Management</Typography.Title>
			<Button type="primary" icon={<PlusOutlined />} onClick={() => openForm(null)}>Add User</Button></div>
		{query.isError && <Alert type="error" showIcon message={query.error.message} />}
		{clients.isError && <Alert type="error" showIcon message={clients.error.message} />}
		{filterClients.isError && <Alert type="error" showIcon message={filterClients.error.message} />}
		<Row gutter={[16, 16]}>{cards.map((card) => <Col xs={24} sm={12} xl={6} key={card.label}>
			<Card className={`admin-stat-card admin-stat-${card.tone}`} loading={query.isLoading}>
				<div className="admin-stat-content"><span className="admin-stat-icon" aria-hidden="true"><Users size={24} /></span>
					<div><div className="admin-stat-title">{card.label}</div><strong className="admin-stat-value">{card.value ?? 0}</strong></div></div>
			</Card></Col>)}</Row>
		<Card title="User Overview" className="admin-table-card" extra={<Space wrap>
			<Input.Search aria-label="Search users" placeholder="Search users" allowClear onChange={(event) => { setSearch(event.target.value); setPage(1); }} />
			<Select aria-label="Filter by client" value={clientId} onChange={(value) => { setClientId(value); setPage(1); }}
				options={[{ value: "", label: "All clients" }, ...filterClientOptions]} />
			<Select aria-label="Filter account status" value={status} onChange={(value) => { setStatus(value); setPage(1); }}
				options={[{ value: "", label: "All statuses" }, { value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]} />
			<Select aria-label="Filter presence" value={presence} onChange={(value) => { setPresence(value); setPage(1); }}
				options={[{ value: "", label: "All presence" }, { value: "online", label: "Online" }, { value: "offline", label: "Offline" }]} />
			<Select aria-label="Filter reset permission" value={permission} onChange={(value) => { setPermission(value); setPage(1); }}
				options={[{ value: "", label: "All permissions" }, { value: "allowed", label: "Allowed" }, { value: "blocked", label: "Blocked" }]} />
		</Space>}>
			<Table<User> rowKey="id" loading={query.isLoading} dataSource={query.data?.users ?? []} scroll={{ x: 1250 }}
				pagination={{ current: page, total: query.data?.total ?? 0, pageSize: 10, onChange: setPage, showSizeChanger: false }}
				columns={[
					{ title: "Name", dataIndex: "name", render: (name: string) => <Space><Avatar size="small">{initials(name)}</Avatar>{name}</Space> },
					{ title: "Email", dataIndex: "email" }, { title: "Client Code", dataIndex: "clientCode" }, { title: "Client Name", dataIndex: "clientName" },
					{ title: "Reset Permission", dataIndex: "resetPermission", render: (value: Permission) => <Indicator tone={value} label={value === "allowed" ? "Allowed" : "Blocked"} /> },
					{ title: "Account Status", dataIndex: "status", render: (value: Status) => <CurovoxStatusBadge status={value} /> },
					{ title: "Presence", dataIndex: "online", render: (value: boolean) => <Indicator tone={value ? "online" : "offline"} label={value ? "Online" : "Offline"} /> },
					{ title: "Actions", render: (_: unknown, user: User) => <Space>
						<Button size="small" className="curovox-action curovox-action-primary" icon={<Eye size={14} />} onClick={() => setDetails(user)}>View Details</Button>
						<Button size="small" className="curovox-action curovox-action-warning" icon={<Pencil size={14} />} onClick={() => openForm(user)}>Edit</Button>
						<Dropdown autoFocus trigger={["click"]} menu={{ items: [
							{ key: "password", label: "Reset Password", icon: <KeyRound size={14} />, className: "user-menu-password" },
							{ key: "logout", label: "Force Logout", icon: <LogOut size={14} />, className: "user-menu-logout" },
							{ key: "status", label: user.status === "active" ? "Deactivate" : "Activate", icon: <Power size={14} />, className: user.status === "active" ? "user-menu-deactivate" : "user-menu-activate" },
						], onClick: ({ key }) => {
							mutation.reset();
							if (key === "password") { passwordForm.resetFields(); setPasswordUser(user); }
							else if (key === "logout") setLogoutUser(user);
							else setStatusChange({ user, status: user.status === "active" ? "inactive" : "active" });
						} }}>
							<Button size="small" icon={<MoreHorizontal size={14} />}>More <ChevronDown size={12} /></Button>
						</Dropdown>
					</Space> },
				]} />
		</Card>
		<Modal className="client-form-modal user-management-modal" centered title={editing ? "Edit User" : "Add User"} open={formOpen}
			onCancel={() => { setFormOpen(false); form.resetFields(); }} onOk={() => form.submit()} confirmLoading={mutation.isPending} okText={editing ? "Save" : "Create"}>
			<Form form={form} layout="vertical" onFinish={submit} requiredMark={false}>
				{editing ? <Form.Item label="Client"><Input value={`${editing.clientCode} — ${editing.clientName}`} disabled /></Form.Item> :
					<Form.Item name="clientId" label="Client" rules={[{ required: true, message: "Select a client." }]}>
						<Select showSearch optionFilterProp="label" placeholder="Select an active client" loading={clients.isLoading} options={clientOptions} />
					</Form.Item>}
				<Form.Item name="name" label="Name" rules={[{ required: true, whitespace: true, min: 2, max: 100, message: "Enter a name between 2 and 100 characters." }]}><Input prefix={<UserRound size={16} />} maxLength={100} /></Form.Item>
				<Form.Item name="email" label="Email" rules={[{ required: true, message: "Enter an email address." }, { type: "email", message: "Enter a valid email address." }, { max: 255 }]}><Input prefix={<Mail size={16} />} maxLength={255} /></Form.Item>
				{!editing && <>
					<Form.Item name="password" label="Password" rules={[{ validator: passwordRule }]}><Input.Password prefix={<KeyRound size={16} />} autoComplete="new-password" /></Form.Item>
					<Form.Item name="confirmPassword" label="Confirm Password" dependencies={["password"]} rules={[{ required: true, message: "Confirm the password." }, ({ getFieldValue }) => ({ validator: (_, value) => value === getFieldValue("password") ? Promise.resolve() : Promise.reject(new Error("Passwords do not match.")) })]}><Input.Password prefix={<KeyRound size={16} />} autoComplete="new-password" /></Form.Item>
				</>}
				{editing && <Form.Item name="resetPermission" label="Reset Permission"><Select options={[{ value: "blocked", label: "Blocked" }, { value: "allowed", label: "Allowed" }]} /></Form.Item>}
				<Form.Item name="status" label="Account Status"><Select options={[{ value: "active", label: "Active" }, { value: "inactive", label: "Inactive" }]} /></Form.Item>
			</Form>
		</Modal>
		<Modal className="client-form-modal user-management-modal" centered title="Reset Password" open={!!passwordUser}
			onCancel={() => { setPasswordUser(null); passwordForm.resetFields(); }} onOk={() => passwordForm.submit()} confirmLoading={mutation.isPending} okText="Reset Password">
			<Form form={passwordForm} layout="vertical" onFinish={(fields) => { if (passwordUser && !mutation.isPending) mutation.mutate({ kind: "password", id: passwordUser.id, body: fields }); }}>
				<Form.Item name="password" label="New Password" rules={[{ validator: passwordRule }]}><Input.Password prefix={<KeyRound size={16} />} autoComplete="new-password" /></Form.Item>
				<Form.Item name="confirmPassword" label="Confirm Password" dependencies={["password"]} rules={[{ required: true, message: "Confirm the password." }, ({ getFieldValue }) => ({ validator: (_, value) => value === getFieldValue("password") ? Promise.resolve() : Promise.reject(new Error("Passwords do not match.")) })]}><Input.Password prefix={<KeyRound size={16} />} autoComplete="new-password" /></Form.Item>
			</Form>
		</Modal>
		<Modal className="client-details-modal" centered destroyOnHidden width={640}
			title={<span className="client-details-title"><UserRound size={18} aria-hidden="true" /> User Details</span>}
			open={!!details} onCancel={() => setDetails(null)} footer={<Button onClick={() => setDetails(null)}>Close</Button>}>
			{detailsQuery.isError && <Alert type="error" showIcon message={detailsQuery.error.message} />}
			{detailUser && <div className="client-details-content">
				<div className="client-details-identity"><Avatar size={44}>{initials(detailUser.name)}</Avatar>
					<div className="client-details-identity-text"><strong>{detailUser.name}</strong><span>{detailUser.clientCode}</span></div>
					<CurovoxStatusBadge status={detailUser.status} /><Indicator tone={detailUser.online ? "online" : "offline"} label={detailUser.online ? "Online" : "Offline"} /></div>
				<Typography.Title level={5}>User Information</Typography.Title>
				<Descriptions bordered size="small" column={1} items={[
					{ key: "name", label: <><UserRound /> Name</>, children: detailUser.name },
					{ key: "email", label: <><Mail /> Email</>, children: detailUser.email },
					{ key: "code", label: <><Building2 /> Client Code</>, children: detailUser.clientCode },
					{ key: "client", label: <><Building2 /> Client Name</>, children: detailUser.clientName },
					{ key: "permission", label: <><Shield /> Reset Permission</>, children: <Indicator tone={detailUser.resetPermission} label={detailUser.resetPermission === "allowed" ? "Allowed" : "Blocked"} /> },
				]} />
				<Typography.Title level={5}>Record Information</Typography.Title>
				<Descriptions bordered size="small" column={1} items={[
					{ key: "created", label: <><CalendarDays /> Created At</>, children: formatDate(detailUser.createdAt) },
					{ key: "updated", label: <><CalendarDays /> Updated At</>, children: formatDate(detailUser.updatedAt) },
				]} />
			</div>}
		</Modal>
		<Modal title="Force Logout" open={!!logoutUser} confirmLoading={mutation.isPending} onCancel={() => setLogoutUser(null)}
			onOk={() => { if (logoutUser && !mutation.isPending) mutation.mutate({ kind: "logout", id: logoutUser.id, body: {} }); }}>
			<p>All active sessions for this user will be revoked. The user may sign in again if their account and client are active.</p>
		</Modal>
		<Modal title={statusChange?.status === "inactive" ? "Deactivate User" : "Activate User"} open={!!statusChange}
			confirmLoading={mutation.isPending} onCancel={() => setStatusChange(null)}
			onOk={() => {
				if (!statusChange || mutation.isPending) return;
				const { user, status: next, fields } = statusChange;
				mutation.mutate(fields ? { kind: "edit", id: user.id, body: { name: fields.name, email: fields.email, resetPermission: fields.resetPermission, status: next } } :
					{ kind: "status", id: user.id, body: { status: next } });
			}}>
			<p>{statusChange?.status === "inactive" ? "All active sessions will be revoked and the user cannot sign in. Existing records remain unchanged." : "The user may sign in again if their client is active. Revoked sessions are not restored."}</p>
		</Modal>
	</div>;
}
