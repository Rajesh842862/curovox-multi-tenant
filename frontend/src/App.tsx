import { RotateCcw } from "lucide-react";
import { Bounce, ToastContainer, toast } from "react-toastify";
import "./index.css";

import { useCallback, useEffect, useState } from "react";
import CodeBlueAlert from "./components/CodeBlueAlert";
import NavBar from "./components/NavBar";
import ResetConfirmModal from "./components/ResetConfirmModal";
import Slider from "./components/Slider";
import useTheme from "./context/Theme/useTheme";
import useAlert from "./context/useAlert";
import { useSession } from "./context/SessionContext";
import { useQuery } from "@tanstack/react-query";
import { Select } from "antd";
import { apiRequest } from "./api/client";
import AlertGrid from "./components/AlertGrid";
import MonitorState from "./components/MonitorState";

interface AppProps {
	/**
	 * Super Admin Live Monitor renders inside the management shell, so the
	 * surrounding NavBar/sidebar/client selector must stay available.
	 */
	embedded?: boolean;
}

function App({ embedded = false }: AppProps) {
	const { alerts, isUnlocked, isCheckingAudio, connectionStatus, serverError, resetAlerts, monitorClientId, selectMonitorClient, enableAudio } = useAlert();
	const { theme } = useTheme();
	const { identity } = useSession();
	const clients = useQuery({
		queryKey: ["monitor-active-clients"],
		enabled: identity?.role === "super_admin",
		queryFn: async () => {
			return apiRequest<{ clients: { id: number; clientCode: string; clientName: string }[] }>("/api/admin/users/clients");
		},
		retry: false,
	});
	const [isMobile, setIsMobile] = useState(window.innerWidth < 740);
	const [resetModalClientId, setResetModalClientId] = useState<number | null>(null);
	const [resetInProgress, setResetInProgress] = useState(false);
	const isSuperAdmin = identity?.role === "super_admin";
	const resetAllowed = isSuperAdmin
		? Boolean(monitorClientId)
		: identity?.resetPermission === "allowed";
	const resetAvailable = Boolean(identity && resetAllowed && alerts.length > 0);
	const selectedClient = clients.data?.clients.find((client) => client.id === monitorClientId);
	const superAdminResetAvailable = isSuperAdmin &&
		Boolean(selectedClient && monitorClientId && alerts.length > 0 &&
			connectionStatus === "connected" && !resetInProgress);

	const showSuperAdminResetModal = resetModalClientId !== null && resetModalClientId === monitorClientId;

	const closeSuperAdminResetModal = useCallback((): void => {
		if (!resetInProgress) setResetModalClientId(null);
	}, [resetInProgress]);

	const confirmSuperAdminReset = useCallback(async (): Promise<void> => {
		if (!superAdminResetAvailable || !selectedClient || monitorClientId === null) {
			setResetModalClientId(null);
			return;
		}

		setResetInProgress(true);
		setResetModalClientId(null);
		try {
			// AlertProvider sends the currently selected client ID server-side.
			// The selection guard above prevents a stale confirmation from
			// resetting a different tenant after a client switch.
			await resetAlerts();
		} finally {
			setResetInProgress(false);
		}
	}, [monitorClientId, resetAlerts, selectedClient, superAdminResetAvailable]);
	useEffect(() => {
		const handleResize = () => {
			setIsMobile(window.innerWidth < 740);
		};

		window.addEventListener("resize", handleResize);

		return () => window.removeEventListener("resize", handleResize);
	}, []);

	useEffect(() => {
		if (serverError?.message?.message) {
			toast.error(serverError.message.message, {
				position: "top-right",
				autoClose: 5000,
				pauseOnFocusLoss: true,
				pauseOnHover: true,
				draggable: true,
				theme: theme === "light" ? "light" : "dark",
				toastId: "server-error",
				transition: Bounce,
				style: { fontSize: "13px", left: "-35px" },
			});
		}
	}, [serverError, theme]);

	const codeBlue = alerts.filter((a) => a.callType?.toLowerCase() === "code blue").sort((a, b) => (b.order ?? 0) - (a.order ?? 0))[0];
	const showCodeBlue = Boolean(codeBlue && isUnlocked);

	// Client Users keep the original automatic, viewport-covering Code Blue.
	// The Super Admin keeps the management shell and sees Code Blue inside the
	// monitoring content area instead. Reset stays available in both variants.
	if (showCodeBlue && !embedded && codeBlue) {
		return (
			<CodeBlueAlert
				alert={codeBlue}
				variant="fullscreen"
				canReset={resetAvailable}
				onReset={resetAlerts}
			/>
		);
	}

	return (
		<div className={`app-root ${embedded ? "monitor-embedded" : "h-screen"}`}>
			{!embedded && <NavBar />}
			{isSuperAdmin && <div className="monitor-client-picker">
				<div className="monitor-client-selector">
					<label htmlFor="monitor-client-select">Monitor client</label>
					<Select id="monitor-client-select" aria-label="Monitor client" showSearch allowClear
						optionFilterProp="label" placeholder="Select an active client"
						loading={clients.isLoading} value={monitorClientId ?? undefined}
						onChange={(value: number | undefined) => {
							setResetModalClientId(null);
							selectMonitorClient(value ?? null);
						}}
						options={clients.data?.clients.map((client) => ({ value: client.id, label: `${client.clientCode} — ${client.clientName}` })) ?? []} />
				</div>
				<div className="monitor-client-actions" aria-live="polite">
					<span className="monitor-active-count">
						{alerts.length} ACTIVE {alerts.length === 1 ? "ALERT" : "ALERTS"}
					</span>
					<button
						type="button"
						className="reset-alerts-btn"
						disabled={!superAdminResetAvailable}
						onClick={() => setResetModalClientId(monitorClientId)}
					>
						<RotateCcw size={14} />
						Reset Alerts
					</button>
				</div>
				{clients.isError && <span role="alert">{clients.error.message}</span>}
			</div>}
			<div className="monitor-stage">
				{isSuperAdmin && !monitorClientId ? (
					<MonitorState state="select-client" enableAudio={enableAudio} />
				) : showCodeBlue && codeBlue ? (
					<CodeBlueAlert
						alert={codeBlue}
						variant="content"
						canReset={resetAvailable}
						onReset={resetAlerts}
					/>
				) : connectionStatus === "disconnected" ? (
					<MonitorState state="disconnected" enableAudio={enableAudio} />
				) : !isUnlocked && (isCheckingAudio || connectionStatus === "connecting") ? (
					<MonitorState state="audio-checking" enableAudio={enableAudio} />
				) : !isUnlocked ? (
					<MonitorState state="audio-locked" enableAudio={enableAudio} />
				) : alerts.length === 0 ? (
					<Slider fill={embedded} />
				) : (
					<AlertGrid alerts={alerts} theme={theme} isMobile={isMobile} />
				)}
			</div>
			{isSuperAdmin && selectedClient && (
				<ResetConfirmModal
					isOpen={showSuperAdminResetModal}
					onConfirm={() => void confirmSuperAdminReset()}
					onCancel={closeSuperAdminResetModal}
					clientName={selectedClient.clientName}
					clientCode={selectedClient.clientCode}
					activeAlertCount={alerts.length}
				/>
			)}
			<ToastContainer limit={3} style={{ width: "300px",  top: "120px", }} />
		</div>
	);
}

export default App;
