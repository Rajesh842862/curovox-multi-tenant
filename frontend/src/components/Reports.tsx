import { useNavigate, useSearchParams } from "react-router-dom";
import { Bounce, ToastContainer } from "react-toastify";
import useTheme from "../context/Theme/useTheme";
import useReportRequest from "../hooks/useReportRequest";
import AlertCounts from "./AlertCounts";
import AudioLockedState from "./AudioLockedState";
import NavBar from "./NavBar";
import ReportCsvExport from "./ReportCsvExport";
import ReportErrorState from "./ReportErrorState";
import ReportTable from "./ReportTable";
import noDataImg from "../assets/dataNotFound.png";
import { formatDate } from "../reporting/formatters";

const Reports = ({ embedded = false }: { embedded?: boolean }) => {
	const { theme } = useTheme();
	const navigate = useNavigate();
	const [searchParams] = useSearchParams();
	const urlClientId = searchParams.get("clientId") ?? "";
	const { reportData, formError, from, to, formLoading } = useReportRequest({ embedded, autoLoad: true });

	return (
		<div className={`app-root reports-surface ${embedded ? "generated-report-surface" : "client-generated-report-surface"} ${formError ? "report-failure-surface" : ""}`}>
			{!embedded && <NavBar />}
			<AudioLockedState>
				{formError ? (
					<ReportErrorState />
				) : formLoading ? (
					<div className="report-state flex flex-col gap-8 justify-center items-center">
						<span className="loader" />
						<span className="animate-pulse text-[clamp(20px,2.8vw,20px)] font-[Roboto_Condensed] uppercase tracking-widest font-semibold">
							Loading Report...
						</span>
					</div>
				) : reportData.length === 0 ? (
					<div className="report-state report-empty-state flex justify-center fade-animation flex-col gap-7 items-center">
						<img src={noDataImg} className="w-full max-w-2xl saturate-110 mx-auto fade-animation" alt="No Data Found" />
						<span className="uppercase tracking-wider text-[clamp(18px,2.8vw,22px)] fade-animation text-center animate-pulse">
							No records found for the selected date range!
						</span>
						<button
							onClick={() => navigate(embedded
								? `/admin/reports/form${urlClientId ? `?clientId=${encodeURIComponent(urlClientId)}` : ""}`
								: "/form")}
							className="fade-animation px-[clamp(12px,4vw,20px)] py-[clamp(8px,2.5vw,12px)] text-[clamp(15px,2.8vw,18px)] border border-(--neon-purple) text-(--neon-purple) bg-(--neon-purple-bg) uppercase cursor-pointer rounded hover:bg-(--neon-purple) hover:text-white hover:shadow-[0_0_12px_var(--neon-purple)] transition-all duration-300 ease-in-out active:scale-95"
						>
							Try selecting a different date range
						</button>
					</div>
				) : (
					<div className="generated-report-content flex flex-col">
						<div className="text-center mt-6 font-[Roboto_Condensed] font-bold flex justify-center items-center gap-10 shrink-0">
							<span className="text-[clamp(20px,3vw,25px)] table-report tracking-wide uppercase text-(--text)">
								System-generated report for the selected period : {formatDate(from)} {"\u2013"} {formatDate(to)}
							</span>
						</div>
						<AlertCounts className="reporting-count-grid" />
						<ReportCsvExport reportData={reportData} from={from} to={to} />
						<ReportTable reportData={reportData} embedded={embedded} />
					</div>
				)}
			</AudioLockedState>
			<ToastContainer
				position="top-right"
				autoClose={3000}
				theme={theme}
				pauseOnFocusLoss
				pauseOnHover
				limit={3}
				draggable
				transition={Bounce}
			/>
		</div>
	);
};

export default Reports;
