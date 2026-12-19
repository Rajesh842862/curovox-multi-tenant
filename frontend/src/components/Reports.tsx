import { useVirtualizer } from "@tanstack/react-virtual";
import { Download } from "lucide-react";
import Papa from "papaparse";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Bounce, toast, ToastContainer } from "react-toastify";
import useTheme from "../context/Theme/useTheme";
import useAlert from "../context/useAlert";
import AlertCounts from "./AlertCounts";
import NavBar from "./NavBar";
import axios from "axios";
import { useSearchParams } from "react-router-dom";
import { formatDate as formatReportDate, formatTime as formatReportTime, formatDuration as formatReportDuration, placeDisplayFormat } from "../reporting/formatters";
import { dispatchSessionEnded, getSessionGeneration, isCurrentSessionGeneration } from "../context/sessionLifecycle";
import { requestErrorMessage } from "../api/errorResponse";

import noDataImg from "../assets/dataNotFound.png";
import AudioLockedState from "./AudioLockedState";
import ReportErrorState from "./ReportErrorState";

const Reports = ({ embedded = false }: { embedded?: boolean }) => {
	const { reportData, formError, from, to, formLoading, setFrom, setTo, setReportData, setFormError, setFormLoading, setExcelData } = useAlert();
	const [selectedRow, setSelectedRow] = useState<number | null>(null);
	const reportRequestIdRef = useRef(0);

	const { theme } = useTheme();

	const navigate = useNavigate();
	const [searchParams] = useSearchParams();
	const urlFrom = searchParams.get("fromDate") ?? "";
	const urlTo = searchParams.get("toDate") ?? "";
	const urlClientId = searchParams.get("clientId") ?? "";

	useEffect(() => {
		if (!urlFrom || !urlTo) {
			setReportData([]);
			setFormError("");
			setFormLoading(false);
			return;
		}
		let cancelled = false;
		const requestId = ++reportRequestIdRef.current;
		const sessionGeneration = getSessionGeneration();
		const isCurrentRequest = (): boolean =>
			!cancelled &&
			requestId === reportRequestIdRef.current &&
			isCurrentSessionGeneration(sessionGeneration);
		setFrom(urlFrom);
		setTo(urlTo);
		setFormError("");
		setReportData([]);
		setFormLoading(true);
		void axios.get<import("../types").ReportResponse>("/api/report", {
			params: { fromDate: urlFrom, toDate: urlTo, ...(urlClientId ? { clientId: urlClientId } : {}) },
			withCredentials: true,
		}).then((response) => {
			if (!isCurrentRequest() || response.data?.success !== true || !Array.isArray(response.data?.data)) {
				if (isCurrentRequest()) throw new Error("Malformed report response.");
				return;
			}
			const result = [...response.data.data].sort((a, b) => `${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`) || b.sno - a.sno);
			setExcelData(response.data);
			setFormError("");
			setReportData(result);
		}).catch((error: unknown) => {
			if (!isCurrentRequest()) return;
			if (axios.isAxiosError(error) && error.response?.status === 401 &&
				isCurrentSessionGeneration(sessionGeneration)) {
				dispatchSessionEnded({ generation: sessionGeneration, reason: "session_expired" });
				return;
			}
			const status = axios.isAxiosError(error) ? error.response?.status : undefined;
			if (status === 400 || status === 403) {
				setFormError("");
				setReportData([]);
				setFormLoading(false);
				toast.error(
					requestErrorMessage(
						axios.isAxiosError(error) ? error.response?.data?.message ?? error : error,
						"Unable to fetch report."
					),
					{ toastId: "report-request-error" }
				);
			} else {
				setFormError("Report generation failed. Please try again.");
			}
		}).finally(() => {
			if (isCurrentRequest()) setFormLoading(false);
		});
		return () => {
			cancelled = true;
		};
	}, [setExcelData, setFormError, setFormLoading, setFrom, setReportData, setTo, urlClientId, urlFrom, urlTo]);

	const getCallColor = (type: string): string => {
		switch (type?.toLowerCase()) {
			case "emergency":
				return "text-(--count-danger)";
			case "code blue":
				return "text-(--count-info)";
			case "calling":
				return "text-(--count-success)";
			case "acknowledged":
				return "text-(--count-purple)";
			case "cancelled":
				return "text-(--count-warning)";
			case "reset":
				return "text-cyan-500";
			default:
				return "";
		}
	};

	const downloadCSV = (): void => {
		if (!reportData || reportData.length === 0) return;
		try {
			const formattedData = reportData.map((item, index) => ({
				"S.No": index + 1,
				Date: formatReportDate(item.date),
				Location: item.location,
				Room: placeDisplayFormat(item.room, item.placeType) || "-",
				DeviceType: item.device_type || "-",
			/* ------------------------- Card Number Hide ----------------------------- */
			/* 	"Card Number": item.card_number || "-", */
			/* ------------------------- Attended Hide ----------------------------- */
			/* 	Attended: item.attended || "-", */
				"Call Raised": item.callType || "-",
				"Call Raised Time": formatReportTime(item.startTime),

				Emergency: item.emergency || "-",
				"Emergency Time": formatReportTime(item.emergencyTime),

				"Code Blue": item.codeBlue || "-",
				"Code Blue Time": formatReportTime(item.codeBlueTime),

				"Ack / Canceled / Reset": item.status || "-",
				"Ack / Cancel /Reset Time": formatReportTime(item.statusTime),

				Duration: formatReportDuration(item.duration),
				"Emp No": item.emp_no || "-",
				"Employee Name": item.name || "-",
				Designation: item.designation || "-",
			}));

			const csv = Papa.unparse(formattedData, {
				quotes: true,
				skipEmptyLines: true,
			});

			const blob = new Blob(["\uFEFF" + csv], {
				type: "text/csv;charset=utf-8;",
			});

			const url = URL.createObjectURL(blob);

			const link = document.createElement("a");
			link.href = url;
			link.download = `Tamsen Alert Reports - ( ${formatReportDate(from)} - ${formatReportDate(to)} ).csv`;
			link.click();

			URL.revokeObjectURL(url);

			toast.success("CSV download started", {
				position: "top-right",
				autoClose: 5000,
				pauseOnFocusLoss: true,
				pauseOnHover: true,
				draggable: true,

				toastId: "server-error",
				transition: Bounce,
				style: { zIndex: 99, width: "300px", fontSize: "13px", top: "100px", left: "-30px" },
			});
		} catch (error) {
			console.error("CSV Export Error:", error);
			toast.error("Unable to export CSV. Please try again.", {
				position: "top-right",
				autoClose: 5000,
				pauseOnFocusLoss: true,
				pauseOnHover: true,
				draggable: true,
				theme: theme === "light" ? "light" : "dark",
				toastId: "csv-export-error",
				transition: Bounce,
				style: { zIndex: 99, width: "300px", fontSize: "13px", top: "100px", left: "-30px" },
			});
		}
	};

	const gridStyle: React.CSSProperties = {
	  display: "grid",
	gridTemplateColumns: `
    60px
    repeat(14, minmax(150px, 1fr))
    minmax(240px, 1.5fr)
    minmax(240px, 1.6fr)
  `,
	};

	const parentRef = useRef<HTMLDivElement>(null);

	const rowVirtualizer = useVirtualizer({
		count: reportData?.length,
		getScrollElement: () => parentRef.current,
		estimateSize: () => 53,
		overscan: 5,
		...(embedded ? {} : { getItemKey: (index: number) => reportData[index]?.sno ?? index }),
	});

	return (
		<div className={`app-root reports-surface ${embedded ? "generated-report-surface" : "client-generated-report-surface"} ${formError ? "report-failure-surface" : ""}`}>
			{!embedded && <NavBar />}

			<AudioLockedState>
			{formError ? (
				<ReportErrorState />
			) : formLoading ? (
				<div className="report-state flex flex-col gap-8 justify-center items-center">
					<span className="loader"></span>
					<span className="animate-pulse text-[clamp(20px,2.8vw,20px)] font-[Roboto_Condensed] uppercase tracking-widest font-semibold">
						Loading Report...
					</span>
				</div>
			) : reportData?.length === 0 ? (
				<div className="report-state report-empty-state flex justify-center fade-animation flex-col gap-7 items-center">
					<img
						src={noDataImg}
						className="w-full max-w-2xl saturate-110 mx-auto fade-animation"
						alt="No Data Found"
					/>

					<span className="uppercase tracking-wider text-[clamp(18px,2.8vw,22px)] fade-animation text-center animate-pulse">
						No records found for the selected date range!
					</span>
					<button
						onClick={() => navigate(embedded
							? `/admin/reports/form${urlClientId ? `?clientId=${encodeURIComponent(urlClientId)}` : ""}`
							: "/form")}
						className="
            fade-animation
    px-[clamp(12px,4vw,20px)]
    py-[clamp(8px,2.5vw,12px)]
    text-[clamp(15px,2.8vw,18px)]
    
    border border-(--neon-purple)
    text-(--neon-purple)
    bg-(--neon-purple-bg)

    uppercase cursor-pointer rounded

    hover:bg-(--neon-purple)
    hover:text-white
    hover:shadow-[0_0_12px_var(--neon-purple)]   

    transition-all duration-300 ease-in-out
    active:scale-95
  ">
						Try selecting a different date range
					</button>
				</div>
			) : (
				<div className="generated-report-content flex flex-col">
					<div className="text-center mt-6 font-[Roboto_Condensed] font-bold  flex justify-center  items-center gap-10  shrink-0">
						<span className="text-[clamp(20px,3vw,25px)]  table-report  tracking-wide uppercase text-(--text)">
							System-generated report for the selected period : {formatReportDate(from)} {"\u2013"}{" "}
							{formatReportDate(to)}
						</span>
					</div>
					<AlertCounts className="reporting-count-grid" />

					<button
						onClick={downloadCSV}
						className="
    flex items-center gap-2 self-end fade-animation px-5 py-2 z-10  my-5
        relative -left-6
    border  font-[Roboto_Condensed]
    rounded-lg font-medium tracking-wide cursor-pointer border-(--csv)
  text-(--csv)
  bg-(--csv-bg)

  hover:bg-(--csv)
  hover:text-white
  hover:shadow-[0_0_10px_var(--csv)]
    active:scale-90
  ">
						<Download size={16} />
						CSV
					</button>

					<div
						ref={parentRef}
						className={`${embedded ? "" : "client-report-table "}mx-4 mb-8 border border-(--table-border) fade-animation bg-(--table-bg) overflow-auto`}
						style={{
							...(embedded ? {} : {
								"--report-table-content-height": `${Math.max(120, (reportData.length + 1) * 53 + 2)}px`,
							}),
							scrollbarWidth: "thin",
							scrollbarColor: "var(--table-border) var(--table-bg)",
						} as React.CSSProperties}
						>
						<div className="min-w-350 table-report font-[Roboto_Condensed] font-bold">
							<div
								style={gridStyle}
								className="sticky top-0 z-50 bg-(--table-header) border-(--table-border) uppercase text-lg text-center">
								<div className="border-l border-r text-white border-b bg-(--table-header) border-(--table-border) py-3">
									S.No
								</div>
								<div className="border-r border-b text-white  py-3 bg-(--table-header) border-(--table-border)">
									Date
								</div>
								<div className="border-r border-b text-white  py-3 bg-(--table-header) border-(--table-border)">
									Location
								</div>
								<div className="border-r border-b text-white  py-3 bg-(--table-header) border-(--table-border)">
									Room
								</div>
								<div className="border-r border-b text-white  py-3 bg-(--table-header) border-(--table-border)">
									Device
								</div>
								{/* ------------------ Card Number Hide ---------------------- */}
								{/* <div className="border-r border-b text-white py-3 bg-(--table-header) border-(--table-border)">
									Card Number
								</div> */}
								{/* ------------------ Attended Hide ---------------------- */}
								{/* <div className="border-r border-b text-white py-3 bg-(--table-header) border-(--table-border)">
									Attended
								</div> */}
								<div className="border-r border-b text-white  py-3 bg-(--table-header) border-(--table-border)">
									Call Raised
								</div>
								<div className="border-r border-b text-white  py-3 bg-(--table-header) border-(--table-border)">
									Time
								</div>
								<div className="border-r border-b text-white  py-3 bg-(--table-header) border-(--table-border)">
									Emg
								</div>
								<div className="border-r border-b text-white  py-3 bg-(--table-header) border-(--table-border)">
									Emg.Time
								</div>
								<div className="border-r border-b text-white  py-3 bg-(--table-header) border-(--table-border)">
									C.B
								</div>
								<div className="border-r border-b text-white  py-3 bg-(--table-header) border-(--table-border)">
									C.B Time
								</div>
								<div className="border-r border-b text-white  py-3 bg-(--table-header) border-(--table-border)">
									Status
								</div>
								<div className="border-r border-b text-white  py-3 bg-(--table-header) border-(--table-border)">
									Time
								</div>
								<div className="border-r border-b text-white  py-3 bg-(--table-header) border-(--table-border)">
									Duration
								</div>
								<div className="border-r border-b text-white  py-3 bg-(--table-header) border-(--table-border)">
									Emp No
								</div>
								<div className="border-r border-b text-white  py-3 bg-(--table-header) border-(--table-border)">
									Name
								</div>
								<div className="border-r border-b text-white  py-3 bg-(--table-header) border-(--table-border)">
									Designation
								</div>
							</div>

							<div
								style={{
									height: `${rowVirtualizer.getTotalSize()}px`,
									position: "relative",
								}}>
								{rowVirtualizer.getVirtualItems().map((virtualRow) => {
									const item = reportData[virtualRow.index];

									return (
										<div
											key={virtualRow.key}
											style={{
												...gridStyle,
												position: "absolute",
												top: 0,
												left: 0,
												width: "100%",
												height: "53px",
												transform: `translateY(${virtualRow.start}px)`,
											}}
											onClick={() =>
												setSelectedRow(
													selectedRow === virtualRow.index
														? null
														: virtualRow.index
												)
											}
											className="group text-lg text-center  border-(--table-border) cursor-pointer">
											<div
												className={`border-l border-r border-b border-(--table-border) py-3 transition 
              ${selectedRow === virtualRow.index ? "bg-(--table-hover)" : "group-hover:bg-(--table-hover)"}`}>
												{virtualRow.index + 1}.
											</div>

											<div
												className={`border-r border-b uppercase border-(--table-border) py-3 transition 
              ${selectedRow === virtualRow.index ? "bg-(--table-hover)" : "group-hover:bg-(--table-hover)"}`}>
								{formatReportDate(item.date)}
											</div>
											<div
												className={`uppercase border-r border-b border-(--table-border) py-3 transition 
              ${selectedRow === virtualRow.index ? "bg-(--table-hover)" : "group-hover:bg-(--table-hover)"}`}>
												{item.location}
											</div>
											<div   title={placeDisplayFormat(item.room, item.placeType)}
												className={`uppercase border-r border-b border-(--table-border) py-3 transition 
              ${selectedRow === virtualRow.index ? "bg-(--table-hover)" : "group-hover:bg-(--table-hover)"}`}>
												{placeDisplayFormat(item.room, item.placeType)}
											</div>

											<div
												className={` border-r capitalize border-b border-(--table-border) py-3 transition 
              ${selectedRow === virtualRow.index ? "bg-(--table-hover)" : "group-hover:bg-(--table-hover)"}`}>
												{item.device_type || "-"}
											</div>
											{/* ------------------ Card Number Hide ---------------------- */}
											{/* <div className={`uppercase border-r border-b border-(--table-border) py-3 transition ${selectedRow === virtualRow.index ? "bg-(--table-hover)" : "group-hover:bg-(--table-hover)"}`}>
												{item.card_number || "-"}
											</div> */}
											{/* ------------------ Attended Hide ---------------------- */}
											{/* <div className={`uppercase border-r border-b border-(--table-border) py-3 transition ${selectedRow === virtualRow.index ? "bg-(--table-hover)" : "group-hover:bg-(--table-hover)"}`}>
												{item.attended || "-"}
											</div> */}

											<div
												className={`uppercase border-r border-b border-(--table-border) py-3 transition 
              ${selectedRow === virtualRow.index ? "bg-(--table-hover)" : "group-hover:bg-(--table-hover)"} 
              ${getCallColor(item.callType)}`}>
												{item.callType || "-"}
											</div>

											<div
												className={`uppercase border-r border-b border-(--table-border) py-3 transition 
              ${selectedRow === virtualRow.index ? "bg-(--table-hover)" : "group-hover:bg-(--table-hover)"}`}>
								{new Date(item.startTime).toLocaleTimeString("en-IN")}
											</div>

											<div
												className={`uppercase border-r border-b border-(--table-border) py-3 text-red-500 transition 
              ${selectedRow === virtualRow.index ? "bg-(--table-hover)" : "group-hover:bg-(--table-hover)"}`}>
												{item.emergency}
											</div>

											<div
												className={`uppercase border-r border-b border-(--table-border) py-3 transition 
              ${selectedRow === virtualRow.index ? "bg-(--table-hover)" : "group-hover:bg-(--table-hover)"}`}>
												{item.emergencyTime === "-"
													? "-"
													: new Date(item.emergencyTime).toLocaleTimeString("en-IN")}
											</div>

											<div
												className={`uppercase border-r border-b border-(--table-border) py-3 text-(--count-info) transition 
              ${selectedRow === virtualRow.index ? "bg-(--table-hover)" : "group-hover:bg-(--table-hover)"}`}>
												{item.codeBlue}
											</div>

											<div
												className={`uppercase border-r border-b border-(--table-border) py-3 transition 
              ${selectedRow === virtualRow.index ? "bg-(--table-hover)" : "group-hover:bg-(--table-hover)"}`}>
												{item.codeBlueTime === "-"
													? "-"
													: new Date(item.codeBlueTime).toLocaleTimeString("en-IN")}
											</div>

											<div
												className={`border-r ${getCallColor(item.status)} uppercase border-b border-(--table-border) py-3 transition 
              ${selectedRow === virtualRow.index ? "bg-(--table-hover)" : "group-hover:bg-(--table-hover)"}`}>
												{item.status}
											</div>

											<div
												className={`border-r border-b uppercase border-(--table-border) py-3 transition 
              ${selectedRow === virtualRow.index ? "bg-(--table-hover)" : "group-hover:bg-(--table-hover)"}`}>
												{item.statusTime === "-"
													? "-"
													: new Date(item.statusTime).toLocaleTimeString("en-IN")}
											</div>

											<div
												className={`uppercase border-r border-b border-(--table-border) py-3 transition 
              ${selectedRow === virtualRow.index ? "bg-(--table-hover)" : "group-hover:bg-(--table-hover)"}`}>
												{formatReportDuration(item.duration)}
											</div>

											<div title={item.emp_no || "-"}
												className={`uppercase border-r border-b border-(--table-border) py-3 transition 
              ${selectedRow === virtualRow.index ? "bg-(--table-hover)" : "group-hover:bg-(--table-hover)"}`}>
												{item.emp_no || "-"}
											</div>

											<div title={item.name || "-"}
												className={`uppercase border-r border-b border-(--table-border) py-3 transition 
              ${selectedRow === virtualRow.index ? "bg-(--table-hover)" : "group-hover:bg-(--table-hover)"}`}>
												{item.name || "-"}
											</div>

											<div title={item.designation || "-"}
												className={`uppercase border-r border-b border-(--table-border) py-3 transition 
              ${selectedRow === virtualRow.index ? "bg-(--table-hover)" : "group-hover:bg-(--table-hover)"}`}>
												{item.designation || "-"}
											</div>
										</div>
									);
								})}
							</div>
						</div>
					</div>
				</div>
			)}
			</AudioLockedState>
			<ToastContainer
				position="top-right"
				autoClose={3000}
				theme={theme}
				pauseOnFocusLoss={true}
				pauseOnHover={true}
				limit={3}
				draggable={true}
				transition={Bounce}
			/>
		</div>
	);
};

export default Reports;
