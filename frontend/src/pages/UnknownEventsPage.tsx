import { useEffect, useMemo, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import {
	BellRing, Building2, CalendarDays, CircleX, Clock3, Database, Eye, FileQuestion,
	MapPin, UserRound,
} from "lucide-react";
import {
	Alert, Button, Card, Col, DatePicker, Descriptions, Empty, Input, Modal, Row,
	Select, Skeleton, Space, Table, Tag, Typography,
} from "antd";
import type { Dayjs } from "dayjs";
import { useSession } from "../context/SessionContext";
import { frontendEnvironment } from "../config/environment";

type Classification = "missing" | "invalid" | "inactive";
type UnknownEvent = {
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
	classification: Classification;
	matchedClientName: string | null;
	matchedClientStatus: "inactive" | null;
};
type Payload = {
	events: UnknownEvent[];
	total: number;
	summary: { total: number; missing: number; invalid: number; inactive: number };
};
type DetailsPayload = { event: UnknownEvent };

class RequestError extends Error {
	constructor(message: string, readonly status: number) { super(message); }
}

async function request<T>(url: string): Promise<T> {
	const response = await fetch(url, { credentials: "include" });
	const data = await response.json() as { message?: string };
	if (response.status === 401) window.dispatchEvent(new Event("curovox:session-ended"));
	if (!response.ok) throw new RequestError(data.message ?? "Unable to load unknown events.", response.status);
	return data as T;
}

function dateOnly(value: string): string {
	const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
	return match ? `${match[3]}-${match[2]}-${match[1]}` : value;
}

function timeOnly(value: string): string {
	const match = value.match(/(?:^|T|\s)(\d{2}):(\d{2}):(\d{2})/);
	if (!match) return value;
	const hour = Number(match[1]);
	return `${hour % 12 || 12}:${match[2]}:${match[3]} ${hour >= 12 ? "PM" : "AM"}`;
}

function eventDateTime(event: UnknownEvent): string {
	return `${dateOnly(event.date)} ${timeOnly(event.time)}`;
}

function receivedDateTime(value: string): string {
	const match = value.match(/^(\d{4})-(\d{2})-(\d{2})[T\s](\d{2}):(\d{2}):(\d{2})/);
	return match ? `${match[3]}-${match[2]}-${match[1]} ${timeOnly(`${match[4]}:${match[5]}:${match[6]}`)}` : value;
}

function clientCodeLabel(value: string | null): string {
	if (value === null) return "NULL";
	if (value === "") return "Empty";
	if (value.trim() === "") return "Blank";
	return value;
}

function classificationLabel(value: Classification): string {
	return value === "missing" ? "Missing Client Code" : value === "invalid" ? "Invalid Client Code" : "Inactive Client";
}

function eventTone(value: string): string {
	const normalized = value.toLowerCase();
	return normalized === "emergency" ? "danger" : normalized === "code blue" ? "codeblue" :
		normalized === "calling" ? "success" : "neutral";
}

function eventIcon(value: string) {
	const normalized = value.toLowerCase();
	return normalized === "emergency" ? <CircleX size={24} /> : normalized === "code blue" ?
		<Database size={24} /> : <BellRing size={24} />;
}

function DetailSection({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
	return <section className="unknown-details-section">
		<Typography.Title level={5}><span className="unknown-section-icon">{icon}</span>{title}</Typography.Title>
		{children}
	</section>;
}

function EventDetails({ event, onClose }: { event: UnknownEvent; onClose: () => void }) {
	return <Modal
		className="unknown-event-details-modal"
		title="Event Details"
		open
		centered
		width={720}
		onCancel={onClose}
		footer={<Button onClick={onClose}>Close</Button>}
	>
		<div className="unknown-event-identity">
			<span className={`unknown-event-icon unknown-event-tone-${eventTone(event.callType)}`}>{eventIcon(event.callType)}</span>
			<div><strong>Event #{event.sno}</strong>
				<span className={`unknown-event-type unknown-event-tone-${eventTone(event.callType)}`}>{event.callType}</span>
				<span className={`unknown-classification unknown-classification-${event.classification}`}>{classificationLabel(event.classification)}</span>
			</div>
		</div>
		<Row gutter={[12, 12]} className="unknown-event-time-cards">
			<Col xs={24} sm={12}><Card><CalendarDays /><span>Event Date</span><strong>{dateOnly(event.date)}</strong></Card></Col>
			<Col xs={24} sm={12}><Card><Clock3 /><span>Event Time</span><strong>{timeOnly(event.time)}</strong></Card></Col>
		</Row>
		<DetailSection title="Client Information" icon={<Building2 size={16} />}>
			<Descriptions bordered size="small" column={{ xs: 1, sm: 2 }} items={[
				{ key: "code", label: "Received Client Code", children: clientCodeLabel(event.clientCode) },
				{ key: "matched", label: "Matched Client", children: event.matchedClientName ?? "—" },
				{ key: "status", label: "Classification", children: classificationLabel(event.classification) },
				...(event.matchedClientName ? [{ key: "client-status", label: "Client Status", children: "Inactive" }] : []),
			]} />
		</DetailSection>
		<DetailSection title="Location Information" icon={<MapPin size={16} />}>
			<Descriptions bordered size="small" column={{ xs: 1, sm: 2 }} items={[
				{ key: "room", label: "Room", children: event.room || "—" },
				{ key: "floor", label: "Floor", children: event.floor || "—" },
				{ key: "tower", label: "Tower", children: event.tower || "—" },
				{ key: "location", label: "Location", children: event.location || "—" },
				{ key: "place", label: "Place Type", children: event.placeType || "—" },
			]} />
		</DetailSection>
		<DetailSection title="Event Information" icon={<BellRing size={16} />}>
			<Descriptions bordered size="small" column={{ xs: 1, sm: 2 }} items={[
				{ key: "type", label: "Event Type", children: <span className={`unknown-event-type unknown-event-tone-${eventTone(event.callType)}`}>{event.callType}</span> },
				{ key: "device", label: "Device Type", children: event.deviceType || "—" },
				{ key: "card", label: "Card Number", children: event.cardNumber || "—" },
				{ key: "attended", label: "Attended", children: event.attended || "—" },
				{ key: "event-time", label: "Event Date & Time", children: eventDateTime(event) },
				{ key: "received", label: "Database Received", children: receivedDateTime(event.timeOfDb) },
			]} />
		</DetailSection>
		<DetailSection title="Employee Information" icon={<UserRound size={16} />}>
			<Descriptions bordered size="small" column={{ xs: 1, sm: 2 }} items={[
				{ key: "number", label: "Employee Number", children: event.employeeNumber || "—" },
				{ key: "name", label: "Employee Name", children: event.employeeName || "—" },
				{ key: "designation", label: "Designation", children: event.designation || "—" },
			]} />
		</DetailSection>
	</Modal>;
}

export default function UnknownEventsPage() {
	const { clearSession } = useSession();
	const [searchInput, setSearchInput] = useState("");
	const [search, setSearch] = useState("");
	const [classification, setClassification] = useState("");
	const [eventType, setEventType] = useState("");
	const [dates, setDates] = useState<[Dayjs | null, Dayjs | null]>([null, null]);
	const [page, setPage] = useState(1);
	const [selectedSno, setSelectedSno] = useState<number | null>(null);

	useEffect(() => {
		const timer = window.setTimeout(() => { setSearch(searchInput.trim()); setPage(1); }, 300);
		return () => window.clearTimeout(timer);
	}, [searchInput]);

	const queryUrl = useMemo(() => {
		const params = new URLSearchParams({
			search, classification, eventType, page: String(page), pageSize: "10",
		});
		if (dates[0]) params.set("fromDate", dates[0].format("YYYY-MM-DD"));
		if (dates[1]) params.set("toDate", dates[1].format("YYYY-MM-DD"));
		return `/api/admin/unknown-events?${params}`;
	}, [classification, dates, eventType, page, search]);
	const query = useQuery({
		queryKey: ["unknown-events", queryUrl],
		queryFn: () => request<Payload>(queryUrl),
		refetchInterval: frontendEnvironment.refreshIntervalMs,
		refetchOnWindowFocus: true,
		retry: false,
	});
	const detailsQuery = useQuery({
		queryKey: ["unknown-event", selectedSno],
		queryFn: () => request<DetailsPayload>(`/api/admin/unknown-events/${selectedSno}`),
		enabled: selectedSno !== null,
		retry: false,
	});
	useEffect(() => {
		if (query.error instanceof RequestError && query.error.status === 401) clearSession();
		if (detailsQuery.error instanceof RequestError && detailsQuery.error.status === 401) {
			clearSession();
		}
	}, [clearSession, detailsQuery.error, query.error]);

	const clearFilters = () => {
		setSearchInput(""); setSearch(""); setClassification(""); setEventType("");
		setDates([null, null]); setPage(1);
	};
	const summaryCards = [
		{ label: "Total Flagged Events", value: query.data?.summary.total, icon: <Database />, tone: "primary" },
		{ label: "Missing Client Code", value: query.data?.summary.missing, icon: <FileQuestion />, tone: "warning" },
		{ label: "Invalid Client Code", value: query.data?.summary.invalid, icon: <CircleX />, tone: "danger" },
		{ label: "Inactive Client Events", value: query.data?.summary.inactive, icon: <Building2 />, tone: "purple" },
	];

	return <div className="admin-dashboard unknown-events-page">
		<div className="admin-page-heading">
			<Typography.Title level={2}>Unknown Events</Typography.Title>
			<p>Monitor events without a valid active client assignment.</p>
		</div>
		{query.isError && <Alert type="error" showIcon message={query.error.message} />}
		<Row gutter={[16, 16]} className="admin-stat-grid unknown-summary-grid">
			{summaryCards.map((card) => <Col xs={12} sm={12} xl={6} key={card.label}>
				<Card className={`admin-stat-card admin-stat-${card.tone}`} loading={query.isLoading}>
					<div className="admin-stat-content"><span className="admin-stat-icon">{card.icon}</span>
						<div><div className="admin-stat-title">{card.label}</div><strong className="admin-stat-value">{card.value ?? 0}</strong></div>
					</div>
				</Card>
			</Col>)}
		</Row>
		<Card className="admin-table-card unknown-events-table-card">
			<div className="unknown-events-filters">
				<Input.Search aria-label="Search events" placeholder="Search events..." value={searchInput} allowClear onChange={(event) => setSearchInput(event.target.value)} />
				<Select aria-label="Filter by classification" value={classification} onChange={(value) => { setClassification(value); setPage(1); }}
					options={[{ value: "", label: "All Classifications" }, { value: "missing", label: "Missing Client Code" }, { value: "invalid", label: "Invalid Client Code" }, { value: "inactive", label: "Inactive Client" }]} />
				<Select aria-label="Filter by event type" value={eventType} onChange={(value) => { setEventType(value); setPage(1); }}
					options={[{ value: "", label: "All Event Types" }, "Calling", "Emergency", "Code Blue", "Acknowledged", "Cancel", "Reset"].map((item) => typeof item === "string" ? { value: item, label: item } : item)} />
				<DatePicker.RangePicker aria-label="Filter by date range" format="DD-MM-YYYY" value={dates} onChange={(value) => { setDates(value as [Dayjs | null, Dayjs | null]); setPage(1); }} />
				<Button className="curovox-action curovox-action-primary" onClick={clearFilters}>Clear Filters</Button>
			</div>
			<Table<UnknownEvent>
				rowKey="sno"
				loading={query.isLoading || query.isFetching}
				dataSource={query.data?.events ?? []}
				scroll={{ x: 1180 }}
				locale={{ emptyText: <Empty image={Empty.PRESENTED_IMAGE_SIMPLE} description={query.isError ? "Unable to load events" : search || classification || eventType || dates[0] ? "No matching events" : "No flagged events"} /> }}
				pagination={{ current: page, total: query.data?.total ?? 0, pageSize: 10, showSizeChanger: false, onChange: setPage }}
				columns={[
					{ title: "S.No", dataIndex: "sno", width: 76 },
					{ title: "Client Code", dataIndex: "clientCode", render: (value: string | null) => clientCodeLabel(value) },
					{ title: "Room", dataIndex: "room" },
					{ title: "Location", dataIndex: "location" },
					{ title: "Device Type", dataIndex: "deviceType" },
					{ title: "Event Type", dataIndex: "callType", render: (value: string) => <span className={`unknown-event-type unknown-event-tone-${eventTone(value)}`}>{value}</span> },
					{ title: "Date & Time", key: "date-time", render: (_: unknown, event: UnknownEvent) => <span className="unknown-date-time"><strong>{dateOnly(event.date)}</strong><small>{timeOnly(event.time)}</small></span> },
					{ title: "Classification", dataIndex: "classification", render: (value: Classification) => <Tag className={`unknown-classification-tag unknown-classification-${value}`}><span className="unknown-classification-dot" />{classificationLabel(value)}</Tag> },
					{ title: "Actions", key: "actions", fixed: "right", render: (_: unknown, event: UnknownEvent) => <Button className="curovox-action curovox-action-primary" size="small" icon={<Eye size={14} />} onClick={() => setSelectedSno(event.sno)} aria-label={`View event ${event.sno}`}>View</Button> },
				]}
			/>
		</Card>
		{selectedSno !== null && detailsQuery.isLoading && <Modal open title="Event Details" footer={null} onCancel={() => setSelectedSno(null)}><Skeleton active /></Modal>}
		{selectedSno !== null && detailsQuery.data?.event && <EventDetails event={detailsQuery.data.event} onClose={() => setSelectedSno(null)} />}
		{selectedSno !== null && detailsQuery.isError && <Modal open title="Event Details" footer={<Button onClick={() => setSelectedSno(null)}>Close</Button>} onCancel={() => setSelectedSno(null)}><Alert type="error" showIcon message={detailsQuery.error.message} /></Modal>}
	</div>;
}
