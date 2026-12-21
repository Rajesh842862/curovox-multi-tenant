import { Download } from "lucide-react";
import Papa from "papaparse";
import { Bounce, toast } from "react-toastify";
import useTheme from "../context/Theme/useTheme";
import { formatDate, formatDuration, formatTime, placeDisplayFormat } from "../reporting/formatters";
import type { ProcessedReport } from "../types";

interface ReportCsvExportProps {
	reportData: ProcessedReport[];
	from: string;
	to: string;
}

export default function ReportCsvExport({ reportData, from, to }: ReportCsvExportProps) {
	const { theme } = useTheme();

	const downloadCSV = (): void => {
		if (reportData.length === 0) return;
		try {
			const formattedData = reportData.map((item, index) => ({
				"S.No": index + 1,
				Date: formatDate(item.date),
				Location: item.location,
				Room: placeDisplayFormat(item.room, item.placeType) || "-",
				DeviceType: item.device_type || "-",
				"Call Raised": item.callType || "-",
				"Call Raised Time": formatTime(item.startTime),
				Emergency: item.emergency || "-",
				"Emergency Time": formatTime(item.emergencyTime),
				"Code Blue": item.codeBlue || "-",
				"Code Blue Time": formatTime(item.codeBlueTime),
				"Ack / Canceled / Reset": item.status || "-",
				"Ack / Cancel /Reset Time": formatTime(item.statusTime),
				Duration: formatDuration(item.duration),
				"Emp No": item.emp_no || "-",
				"Employee Name": item.name || "-",
				Designation: item.designation || "-",
			}));
			const csv = Papa.unparse(formattedData, { quotes: true, skipEmptyLines: true });
			const blob = new Blob(["\uFEFF" + csv], { type: "text/csv;charset=utf-8;" });
			const url = URL.createObjectURL(blob);
			const link = document.createElement("a");
			link.href = url;
			link.download = `Tamsen Alert Reports - ( ${formatDate(from)} - ${formatDate(to)} ).csv`;
			link.click();
			URL.revokeObjectURL(url);
			toast.success("CSV download started", {
				position: "top-right", autoClose: 5000, pauseOnFocusLoss: true,
				pauseOnHover: true, draggable: true, toastId: "server-error",
				transition: Bounce,
				style: { zIndex: 99, width: "300px", fontSize: "13px", top: "100px", left: "-30px" },
			});
		} catch (error) {
			console.error("CSV Export Error:", error);
			toast.error("Unable to export CSV. Please try again.", {
				position: "top-right", autoClose: 5000, pauseOnFocusLoss: true,
				pauseOnHover: true, draggable: true, theme: theme === "light" ? "light" : "dark",
				toastId: "csv-export-error", transition: Bounce,
				style: { zIndex: 99, width: "300px", fontSize: "13px", top: "100px", left: "-30px" },
			});
		}
	};

	return (
		<button
			onClick={downloadCSV}
			className="flex items-center gap-2 self-end fade-animation px-5 py-2 z-10 my-5 relative -left-6 border font-[Roboto_Condensed] rounded-lg font-medium tracking-wide cursor-pointer border-(--csv) text-(--csv) bg-(--csv-bg) hover:bg-(--csv) hover:text-white hover:shadow-[0_0_10px_var(--csv)] active:scale-90"
		>
			<Download size={16} />
			CSV
		</button>
	);
}
