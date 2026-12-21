import { Phone, Stethoscope, TriangleAlert } from "lucide-react";
import CallingBed from "../assets/CallingBed.png";
import CallingToilet from "../assets/CallingToilet.png";
import EmergencyBed from "../assets/EmergencyBed.png";
import EmergencyToilet from "../assets/EmergencyToilet.png";
import BlueCodeBed from "../assets/BlueCodeBed.png";
import BlueCodeToilet from "../assets/BlueCodeToilet.png";
import type { Alert, Theme } from "../types";

const TOILET_DEVICE_HINTS = [
	"toilet", "rest room", "restroom", "wash room", "washroom",
	"bath room", "bathroom", "rest",
];

const isRoom = (placeType?: string): boolean =>
	placeType?.trim().toLowerCase() === "room";

const roomNumberFormat = (room: string): string => {
	const cleanRoom = room.replace(/^[A-Za-z]+/, "");
	return cleanRoom.replace(/^0+/, "") || "0";
};

const placeDisplayFormat = (room: string, placeType: string): string =>
	isRoom(placeType) ? `ROOM ${roomNumberFormat(room)}` : room.toUpperCase();

interface AlertCardProps {
	alert: Alert;
	theme: Theme;
	isMobile: boolean;
}

export default function AlertCard({ alert, theme, isMobile }: AlertCardProps) {
	const deviceType = alert.device_type?.toLowerCase() ?? "";
	const callType = alert.callType?.toLowerCase() ?? "";
	const isToilet = TOILET_DEVICE_HINTS.some((hint) => deviceType.includes(hint));

	return (
		<div className={`alert-card h-full ${isMobile ? "min-h-125" : ""} w-full ${callType.replace(" ", "-")}`}>
			<div className="alert-type flex justify-center gap-2 items-center">
				<span>
					{callType === "calling" && <Phone className="w-[clamp(10px,2cqw,22px)] h-[clamp(10px,2cqw,22px)]" />}
					{callType === "emergency" && <TriangleAlert className="w-[clamp(10px,2cqw,22px)] h-[clamp(10px,2cqw,22px)]" />}
				</span>
				{alert.callType}
			</div>
			<div className="alert-location">{alert.location}</div>
			<div className="alert-room">{placeDisplayFormat(alert.room, alert.placeType)}</div>
			<div className="alert-location">
				<span className="block mb-3">
					{new Date(`${alert.date}T${alert.time}`)
						.toLocaleString("en-GB", {
							month: "2-digit", day: "2-digit", year: "numeric",
							hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true,
						})
						.replace(/\//g, "-")
						.replace(",", "")}
				</span>
				{!isRoom(alert.placeType) ? (
					<Stethoscope className="w-[clamp(20px,10cqw,100px)] h-auto" />
				) : (
					<>
						{deviceType.includes("bed") && (
							<img
								className={`w-[clamp(20px,10cqw,100px)] h-auto object-contain ${theme === "light" ? "drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]" : ""}`}
								src={theme === "light" ? BlueCodeBed : (callType === "calling" ? CallingBed : EmergencyBed)}
								alt="Bed"
							/>
						)}
						{isToilet && (
							<img
								className={`w-[clamp(20px,10cqw,100px)] h-auto object-contain ${theme === "light" ? "drop-shadow-[0_1px_2px_rgba(0,0,0,0.35)]" : ""}`}
								src={theme === "light" ? BlueCodeToilet : (callType === "calling" ? CallingToilet : EmergencyToilet)}
								alt="Toilet"
							/>
						)}
					</>
				)}
				{alert.device_type}
			</div>
		</div>
	);
}
