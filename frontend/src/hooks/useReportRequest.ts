import { useCallback, useEffect, useRef } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";
import { Bounce, toast } from "react-toastify";
import useTheme from "../context/Theme/useTheme";
import useAlert from "../context/useAlert";
import type { ReportResponse } from "../types";
import { apiRequest, ApiError } from "../api/client";
import { requestErrorMessage } from "../api/errorResponse";
import { dispatchSessionEnded, getSessionGeneration, isCurrentSessionGeneration } from "../context/sessionLifecycle";

interface UseReportRequestOptions {
	embedded?: boolean;
	autoLoad?: boolean;
}

export default function useReportRequest({ embedded = false, autoLoad = false }: UseReportRequestOptions = {}) {
	const {
		from, to, setFrom, setTo, reportData, setReportData,
		formError, setFormError, formLoading, setFormLoading, setExcelData,
	} = useAlert();
	const { theme } = useTheme();
	const navigate = useNavigate();
	const [searchParams] = useSearchParams();
	const selectedClientId = searchParams.get("clientId") ?? "";
	const urlFrom = searchParams.get("fromDate") ?? "";
	const urlTo = searchParams.get("toDate") ?? "";
	const requestIdRef = useRef(0);

	const requestReport = useCallback(async (
		fromDate: string,
		toDate: string,
		navigateAfterSuccess: boolean,
	): Promise<void> => {
		const requestId = ++requestIdRef.current;
		const sessionGeneration = getSessionGeneration();
		const isCurrentRequest = (): boolean =>
			requestId === requestIdRef.current &&
			isCurrentSessionGeneration(sessionGeneration);

		try {
			if (!fromDate || !toDate) {
				toast.error("From Date and To Date are Required !", {
					position: "top-right", autoClose: 5000, pauseOnFocusLoss: true,
					pauseOnHover: true, draggable: true,
					theme: theme === "light" ? "light" : "dark",
					transition: Bounce, style: { zIndex: 99, width: "300px", fontSize: "13px", top: "50px", left: "-30px" },
					toastId: "date-error",
				});
				return;
			}

			setFormError("");
			setReportData([]);
			setFormLoading(true);
			const params = new URLSearchParams({ fromDate, toDate });
			if (selectedClientId) params.set("clientId", selectedClientId);
			const response = await apiRequest<ReportResponse>(`/api/report?${params.toString()}`);

			if (!response || response.success !== true || !Array.isArray(response.data)) {
				throw new Error("Malformed report response.");
			}
			if (!isCurrentRequest()) return;

			const result = [...response.data].sort((a, b) =>
				`${b.date}T${b.time}`.localeCompare(`${a.date}T${a.time}`) || b.sno - a.sno
			);
			setExcelData(response);
			setReportData(result);
			if (navigateAfterSuccess) {
				navigate(embedded
					? `/admin/reports/generated?clientId=${encodeURIComponent(selectedClientId)}&fromDate=${encodeURIComponent(fromDate)}&toDate=${encodeURIComponent(toDate)}`
					: `/reports?fromDate=${encodeURIComponent(fromDate)}&toDate=${encodeURIComponent(toDate)}`);
			}
		} catch (error: unknown) {
			if (!isCurrentRequest()) return;
			if (error instanceof ApiError && error.status === 401) {
				dispatchSessionEnded({ generation: sessionGeneration, reason: "session_expired" });
				return;
			}
			const status = error instanceof ApiError ? error.status : undefined;
			if (status === 400 || status === 403) {
				setFormError("");
				setReportData([]);
				toast.error(requestErrorMessage(error, "Unable to fetch report."), {
					theme: theme === "light" ? "light" : "dark",
					toastId: "report-request-error",
				});
			} else {
				setFormError("Report generation failed. Please try again.");
			}
		} finally {
			if (isCurrentRequest()) setFormLoading(false);
		}
	}, [
		embedded, navigate, selectedClientId, setExcelData, setFormError, setFormLoading,
		setReportData, theme,
	]);

	useEffect(() => {
		if (!autoLoad) return;
		if (!urlFrom || !urlTo) {
			setReportData([]);
			setFormError("");
			setFormLoading(false);
			return;
		}
		setFrom(urlFrom);
		setTo(urlTo);
		void requestReport(urlFrom, urlTo, false);
	}, [
		autoLoad, requestReport, setFormError, setFormLoading, setFrom, setReportData,
		setTo, urlFrom, urlTo,
	]);

	return {
		from, to, setFrom, setTo, reportData, formError, formLoading,
		requestReport: () => requestReport(from, to, true),
		handleClear: () => {
			setFrom("");
			setTo("");
		},
	};
}
