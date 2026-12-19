import { Phone, RotateCcw, Stethoscope, TriangleAlert } from "lucide-react";
import { Bounce, ToastContainer, toast } from "react-toastify";
import "./index.css";

import BlueCodeBed from "./assets/BlueCodeBed.png";
import BlueCodeToilet from "./assets/BlueCodeToilet.png";
import CallingBed from "./assets/CallingBed.png";
import CallingToilet from "./assets/CallingToilet.png";
import EmergencyBed from "./assets/EmergencyBed.png";
import EmergencyToilet from "./assets/EmergencyToilet.png";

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
			const response = await fetch("/api/admin/users/clients", { credentials: "include" });
			if (!response.ok) throw new Error("Unable to load active clients.");
			return response.json() as Promise<{ clients: { id: number; clientCode: string; clientName: string }[] }>;
		},
		retry: false,
	});
	const [isMobile, setIsMobile] = useState(window.innerWidth < 740);
	const [showSuperAdminResetModal, setShowSuperAdminResetModal] = useState(false);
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

	useEffect(() => {
		setShowSuperAdminResetModal(false);
	}, [monitorClientId]);

	const closeSuperAdminResetModal = useCallback((): void => {
		if (!resetInProgress) setShowSuperAdminResetModal(false);
	}, [resetInProgress]);

	const confirmSuperAdminReset = useCallback(async (): Promise<void> => {
		if (!superAdminResetAvailable || !selectedClient || monitorClientId === null) {
			setShowSuperAdminResetModal(false);
			return;
		}

		setResetInProgress(true);
		setShowSuperAdminResetModal(false);
		try {
			// AlertProvider sends the currently selected client ID server-side.
			// The selection guard above prevents a stale confirmation from
			// resetting a different tenant after a client switch.
			await resetAlerts();
		} finally {
			setResetInProgress(false);
		}
	}, [monitorClientId, resetAlerts, selectedClient, superAdminResetAvailable]);
	const isRoom = (placeType?: string): boolean => placeType?.trim().toLowerCase() === "room";

	useEffect(() => {
		const handleResize = () => {
			setIsMobile(window.innerWidth < 740);
		};

		window.addEventListener("resize", handleResize);

		return () => window.removeEventListener("resize", handleResize);
	}, []);

	const roomNumberFormat = (room: string): string => {
		const cleanRoom = room.replace(/^[A-Za-z]+/, "");
		const noLeadingZero = cleanRoom.replace(/^0+/, "") || "0";
		return noLeadingZero;
	};

	const placeDisplayFormat = (room: string, placeType: string): string =>
		isRoom(placeType)
			? `ROOM ${roomNumberFormat(room)}`
			: `${room.toUpperCase()}`;
			// : `${placeType.toUpperCase()} ${room.toUpperCase()}`;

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

	const isToilet = ["toilet", "rest room", "restroom", "wash room", "washroom", "bath room", "bathroom", "rest"];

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

	const total = alerts.length;

	const cols = isMobile
		? 1
		: Math.ceil(Math.sqrt(total));
	const rows = Math.ceil(total / cols);

	return (
		<div className={`app-root ${embedded ? "monitor-embedded" : "h-screen"}`}>
			{!embedded && <NavBar />}
			{isSuperAdmin && <div className="monitor-client-picker">
				<div className="monitor-client-selector">
					<label htmlFor="monitor-client-select">Monitor client</label>
					<Select id="monitor-client-select" aria-label="Monitor client" showSearch allowClear
						optionFilterProp="label" placeholder="Select an active client"
						loading={clients.isLoading} value={monitorClientId ?? undefined}
						onChange={(value: number | undefined) => selectMonitorClient(value ?? null)}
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
						onClick={() => setShowSuperAdminResetModal(true)}
					>
						<RotateCcw size={14} />
						Reset Alerts
					</button>
				</div>
				{clients.isError && <span role="alert">{clients.error.message}</span>}
			</div>}
			<div className="monitor-stage">
				{isSuperAdmin && !monitorClientId ? (
					<div className="disconnected-screen">
						<div className="disconnected-title">SELECT CLIENT</div>
						<div className="disconnected-sub">Choose an active client to begin monitoring.</div>
					</div>
				) : showCodeBlue && codeBlue ? (
					<CodeBlueAlert
						alert={codeBlue}
						variant="content"
						canReset={resetAvailable}
						onReset={resetAlerts}
					/>
				) : connectionStatus === "disconnected" ? (
					<div className="disconnected-screen">
						<div className="disconnected-icon">{"\u26A1"}</div>
						<div className="disconnected-title">SERVER DISCONNECTED</div>
						<div className="disconnected-sub">
							CONNECTION LOST
							<br />
							ATTEMPTING TO RECONNECT...
						</div>
					</div>
				) : !isUnlocked && (isCheckingAudio || connectionStatus === "connecting") ? (
					<div className="idle-container fade-animation" aria-busy="true" />
				) : !isUnlocked ? (
					<div className="idle-container fade-animation">
						<div className="idle-text">
							AUDIO LOCKED
							<br />
							CLICK TO ENABLE ALERT
						</div>
						<button className="enable-btn" onClick={enableAudio}>
							ENABLE AUDIO
						</button>
					</div>
				) : alerts.length === 0 ? (
					<Slider fill={embedded} />
				) : (
					<div
						className="alerts-grid"
						style={{
							display: "grid",
							gridTemplateColumns: `repeat(${cols}, 1fr)`,
							gridTemplateRows: isMobile ? "auto" : `repeat(${rows}, 1fr)`,
							overflowY: isMobile ? "auto" : "hidden",
						}}
					>
						{alerts?.map((alert) => {
							const sno = alert.sno;

							return (
								<div
									key={sno}
									className={`alert-card  h-full ${isMobile && "min-h-125"} w-full ${alert.callType?.toLowerCase().replace(" ", "-")}`}
								>
									<div className="alert-type flex justify-center  gap-2 items-center">
										<span>
											{alert?.callType.toLowerCase() === "calling" && (
												<Phone className="w-[clamp(10px,2cqw,22px)] h-[clamp(10px,2cqw,22px)]" />
											)}
											{alert?.callType.toLowerCase() === "emergency" && (
												<TriangleAlert className="w-[clamp(10px,2cqw,22px)] h-[clamp(10px,2cqw,22px)]" />
											)}
										</span>
										{alert?.callType}
									</div>

									<div className="alert-location">{alert?.location}</div>
									<div className="alert-room">{placeDisplayFormat(alert.room, alert.placeType)}</div>

									<div className="alert-location">
										<span className="block mb-3 ">
											{new Date(`${alert.date}T${alert.time}`)
												.toLocaleString("en-GB", {
													month: "2-digit",
													day: "2-digit",
													year: "numeric",
													hour: "2-digit",
													minute: "2-digit",
													second: "2-digit",
													hour12: true,
												})
												.replace(/\//g, "-")
												.replace(",", "")}
										</span>
						{!isRoom(alert.placeType) ? (
							<Stethoscope className="w-[clamp(20px,10cqw,100px)] h-auto" />
						) : (
							<>
								{alert?.device_type?.toLowerCase().includes("bed") &&
							(theme === "light" ? (
								<img
									className="w-[clamp(20px,10cqw,100px)] h-auto object-contain drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]"
									src={`${alert?.callType.toLowerCase() === "calling" ? BlueCodeBed : BlueCodeBed}`}
									alt="Bed"
								/>
							) : (
								<img
									className="w-[clamp(20px,10cqw,100px)] h-auto object-contain"
									src={`${alert?.callType.toLowerCase() === "calling" ? CallingBed : EmergencyBed}`}
									alt="Bed"
								/>
							))}
								{isToilet.some((k) => alert?.device_type?.toLowerCase().includes(k)) &&
							(theme === "light" ? (
								<img
									className="w-[clamp(20px,10cqw,100px)] h-auto object-contain drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]"
									src={`${alert?.callType.toLowerCase() === "calling" ? BlueCodeToilet : BlueCodeToilet}`}
									alt="Toilet"
								/>
							) : (
								<img
									className="w-[clamp(20px,10cqw,100px)] h-auto object-contain"
									src={`${alert?.callType.toLowerCase() === "calling" ? CallingToilet : EmergencyToilet}`}
									alt="Toilet"
								/>
							))}
							</>
						)}
										{alert?.device_type}
									</div>
								</div>
							);
						})}
					</div>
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
