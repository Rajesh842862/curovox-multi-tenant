import { useState } from "react";
import { Stethoscope } from "lucide-react";
import BlueCodeBed from "../assets/BlueCodeBed.png";
import BlueCodeToilet from "../assets/BlueCodeToilet.png";
import heartBeat from "../assets/wired-outline-1249-heart-beat-loop-cycle.gif";
import type { Alert } from "../types";
import ResetConfirmModal from "./ResetConfirmModal";

type CodeBlueVariant = "fullscreen" | "content";

interface CodeBlueAlertProps {
	alert: Alert;
	/**
	 * `fullscreen` preserves the original Client User overlay.
	 * `content` fills only the Super Admin Live Monitor content area so the
	 * surrounding management navigation stays visible and usable.
	 */
	variant: CodeBlueVariant;
	canReset: boolean;
	onReset: () => void;
}

const TOILET_DEVICE_HINTS = [
	"toilet",
	"rest room",
	"restroom",
	"wash room",
	"washroom",
	"bath room",
	"bathroom",
	"rest",
];

const isRoom = (placeType?: string): boolean =>
	placeType?.trim().toLowerCase() === "room";

const roomNumberFormat = (room: string): string => {
	const cleanRoom = room.replace(/^[A-Za-z]+/, "");
	return cleanRoom.replace(/^0+/, "") || "0";
};

const placeDisplayFormat = (room: string, placeType: string): string =>
	isRoom(placeType) ? `ROOM ${roomNumberFormat(room)}` : room.toUpperCase();

const formatTimestamp = (alert: Alert): string =>
	new Date(`${alert.date}T${alert.time}`)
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
		.replace(",", "");

/**
 * Shared Code Blue visual. The fullscreen variant keeps the original
 * viewport-covering Client User experience, while the content variant is
 * confined to the Super Admin monitoring region.
 */
export default function CodeBlueAlert({ alert, variant, canReset, onReset }: CodeBlueAlertProps) {
	const [showResetModal, setShowResetModal] = useState(false);
	const isToilet = TOILET_DEVICE_HINTS.some((hint) =>
		alert.device_type.toLowerCase().includes(hint)
	);

	return (
		<>
			<div className={`bluecode-screen ${variant === "content" ? "bluecode-screen--content" : ""}`}>
				<img className="size-28" src={heartBeat} alt="beat" />
				<div className="bluecode-title flex justify-center items-center">CODE BLUE </div>
				<div className="bluecode-room">{placeDisplayFormat(alert.room, alert.placeType)}</div>
				<span className="text-[#ffffff99] bluecode-timeStamp font-sans tracking-widest uppercase">
					{formatTimestamp(alert)}
				</span>
				{!isRoom(alert.placeType) ? (
					<Stethoscope size={80} />
				) : (
					<>
						{alert.device_type.toLowerCase().includes("bed") && (
							<img className="w-25" src={BlueCodeBed} alt="Bed" />
						)}
						{isToilet && <img className="w-27" src={BlueCodeToilet} alt="Toilet" />}
					</>
				)}
				<div className="bluecode-location">{alert.device_type}</div>

				<div className="flex items-center gap-4 absolute top-6 right-6">
					<div className="border w-4 h-4 flex justify-center items-center rounded-full animate-ping">
						<div className="w-2 h-2 bg-blue-100 rounded-full" />
					</div>
					<span className="text-[#ffffff99] text-sm tracking-[5px]">ACTIVE</span>
				</div>

				{canReset && (
					<button
						onClick={() => setShowResetModal(true)}
						className="absolute bottom-8 left-1/2 -translate-x-1/2 px-8 py-3 bg-white/10 hover:bg-white/20 border border-white/30 rounded-lg text-white text-lg tracking-widest uppercase cursor-pointer transition-colors backdrop-blur-sm"
					>
						RESET CODE BLUE
					</button>
				)}
			</div>

			<ResetConfirmModal
				isOpen={showResetModal}
				onConfirm={() => {
					setShowResetModal(false);
					onReset();
				}}
				onCancel={() => setShowResetModal(false)}
			/>
		</>
	);
}
