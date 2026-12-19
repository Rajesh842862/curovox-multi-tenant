import { useEffect, useState } from "react";
import useTheme from "../context/Theme/useTheme";
import "../index.css";
import NavBar from "./NavBar";
import TodayCounts from "./TodayCounts";
import WeeklyChart from "./WeeklyChart";
import AudioLockedState from "./AudioLockedState";
import { WeeklyReportResponse } from "../types";
import { frontendEnvironment } from "../config/environment";
import { readResponseError, requestErrorMessage } from "../api/errorResponse";

const DashBoard = () => {
	const [graphData, setGraphData] = useState<WeeklyReportResponse>({} as WeeklyReportResponse);
	const [data, setData] = useState<WeeklyReportResponse>({} as WeeklyReportResponse);
	const [loading, setLoading] = useState(false);
	const [formError, setFormError] = useState("");

	const { theme } = useTheme();

	useEffect(() => {
		const fetchData = async () => {
			const BASE_URL = frontendEnvironment.serverAppUrl;

			try {
				setLoading(true);
				const res = await fetch(`${BASE_URL}/api/weekly/report`);

				if (!res.ok) {
					throw await readResponseError(res, "Unable to load the dashboard report.");
				}

				const data: WeeklyReportResponse = await res?.json();

				setGraphData(data);
				setData(data);
			} catch (error) {
				console.error("API Error:", error);
				setFormError(requestErrorMessage(error, "Unable to load the dashboard report."));
			} finally {
				setLoading(false);
			}
		};

		fetchData();
	}, []);

	return (
		<div className="app-root client-dashboard h-screen items-center overflow-x-hidden scroll-smooth">
			<NavBar />
			<AudioLockedState>
				{formError ? (
				<div className="flex justify-center items-center flex-1">
					<p className="text-center fade-animation text-xl text-[clamp(14px,3vw,2rem)] uppercase animate-pulse text-red-500">
						<span className="  relative -top-0.5"></span> {formError}
					</p>
				</div>
			) : loading ? (
				<div className="flex flex-col gap-8 justify-center items-center flex-1">
					<span className="loader"></span>
					<span className="animate-pulse text-[clamp(20px,2.8vw,20px)] font-[Roboto_Condensed] uppercase tracking-widest font-semibold">
						Loading Report...
					</span>
				</div>
			) : (
				<div className="flex justify-center items-center flex-col flex-1 ">
					<div>
						<h3 className="text-[clamp(1.5rem,2vw,2rem)] font-medium flex fade-animation flex-col  tracking-widest uppercase text-(--accent) text-center mb-2  font-[Roboto_Condensed]">
							Today's Call Summary
						</h3>
						<TodayCounts data={data} className="client-reporting-count-grid" />
					</div>

					<WeeklyChart graphData={graphData} theme={theme} />
				</div>
				)}
			</AudioLockedState>
		</div>
	);
};

export default DashBoard;
