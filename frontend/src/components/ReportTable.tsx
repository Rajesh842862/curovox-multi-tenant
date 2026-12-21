import { useVirtualizer } from "@tanstack/react-virtual";
import { useRef, useState } from "react";
import type { ProcessedReport } from "../types";
import { formatDate, formatDuration, placeDisplayFormat } from "../reporting/formatters";

interface ReportTableProps {
	reportData: ProcessedReport[];
	embedded?: boolean;
}

const gridStyle: React.CSSProperties = {
	display: "grid",
	gridTemplateColumns: "60px repeat(14, minmax(150px, 1fr)) minmax(240px, 1.5fr) minmax(240px, 1.6fr)",
};

const headers = [
	"S.No", "Date", "Location", "Room", "Device", "Call Raised", "Time",
	"Emg", "Emg.Time", "C.B", "C.B Time", "Status", "Time", "Duration",
	"Emp No", "Name", "Designation",
];

const getCallColor = (type: string): string => {
	switch (type?.toLowerCase()) {
		case "emergency": return "text-(--count-danger)";
		case "code blue": return "text-(--count-info)";
		case "calling": return "text-(--count-success)";
		case "acknowledged": return "text-(--count-purple)";
		case "cancelled": return "text-(--count-warning)";
		case "reset": return "text-cyan-500";
		default: return "";
	}
};

const cellClass = (selected: boolean, extra = "") =>
	`border-r border-b border-(--table-border) py-3 transition ${selected ? "bg-(--table-hover)" : "group-hover:bg-(--table-hover)"} ${extra}`;

export default function ReportTable({ reportData, embedded = false }: ReportTableProps) {
	const [selectedRow, setSelectedRow] = useState<number | null>(null);
	const parentRef = useRef<HTMLDivElement>(null);
	const rowVirtualizer = useVirtualizer({
		count: reportData.length,
		getScrollElement: () => parentRef.current,
		estimateSize: () => 53,
		overscan: 5,
		...(embedded ? {} : { getItemKey: (index: number) => reportData[index]?.sno ?? index }),
	});

	return (
		<div
			ref={parentRef}
			className={`${embedded ? "" : "client-report-table "}mx-4 mb-8 border border-(--table-border) fade-animation bg-(--table-bg) overflow-auto`}
			style={{
				...(embedded ? {} : { "--report-table-content-height": `${Math.max(120, (reportData.length + 1) * 53 + 2)}px` }),
				scrollbarWidth: "thin",
				scrollbarColor: "var(--table-border) var(--table-bg)",
			} as React.CSSProperties}
		>
			<div className="min-w-350 table-report font-[Roboto_Condensed] font-bold">
				<div style={gridStyle} className="sticky top-0 z-50 bg-(--table-header) border-(--table-border) uppercase text-lg text-center">
					{headers.map((header, index) => (
						<div key={`${header}-${index}`} className="border-r border-b text-white py-3 bg-(--table-header) border-(--table-border)">
							{header}
						</div>
					))}
				</div>
				<div style={{ height: `${rowVirtualizer.getTotalSize()}px`, position: "relative" }}>
					{rowVirtualizer.getVirtualItems().map((virtualRow) => {
						const item = reportData[virtualRow.index];
						const selected = selectedRow === virtualRow.index;
						return (
							<div
								key={virtualRow.key}
								style={{ ...gridStyle, position: "absolute", top: 0, left: 0, width: "100%", height: "53px", transform: `translateY(${virtualRow.start}px)` }}
								onClick={() => setSelectedRow(selected ? null : virtualRow.index)}
								className="group text-lg text-center border-(--table-border) cursor-pointer"
							>
								<div className={cellClass(selected, "border-l")}>{virtualRow.index + 1}.</div>
								<div className={cellClass(selected, "uppercase")}>{formatDate(item.date)}</div>
								<div className={cellClass(selected, "uppercase")}>{item.location}</div>
								<div title={placeDisplayFormat(item.room, item.placeType)} className={cellClass(selected, "uppercase")}>{placeDisplayFormat(item.room, item.placeType)}</div>
								<div className={cellClass(selected, "capitalize")}>{item.device_type || "-"}</div>
								<div className={cellClass(selected, `uppercase ${getCallColor(item.callType)}`)}>{item.callType || "-"}</div>
								<div className={cellClass(selected, "uppercase")}>{new Date(item.startTime).toLocaleTimeString("en-IN")}</div>
								<div className={cellClass(selected, "uppercase text-red-500")}>{item.emergency}</div>
								<div className={cellClass(selected, "uppercase")}>{item.emergencyTime === "-" ? "-" : new Date(item.emergencyTime).toLocaleTimeString("en-IN")}</div>
								<div className={cellClass(selected, "uppercase text-(--count-info)")}>{item.codeBlue}</div>
								<div className={cellClass(selected, "uppercase")}>{item.codeBlueTime === "-" ? "-" : new Date(item.codeBlueTime).toLocaleTimeString("en-IN")}</div>
								<div className={cellClass(selected, `uppercase ${getCallColor(item.status)}`)}>{item.status}</div>
								<div className={cellClass(selected, "uppercase")}>{item.statusTime === "-" ? "-" : new Date(item.statusTime).toLocaleTimeString("en-IN")}</div>
								<div className={cellClass(selected, "uppercase")}>{formatDuration(item.duration)}</div>
								<div title={item.emp_no || "-"} className={cellClass(selected, "uppercase")}>{item.emp_no || "-"}</div>
								<div title={item.name || "-"} className={cellClass(selected, "uppercase")}>{item.name || "-"}</div>
								<div title={item.designation || "-"} className={cellClass(selected, "uppercase")}>{item.designation || "-"}</div>
							</div>
						);
					})}
				</div>
			</div>
		</div>
	);
}
