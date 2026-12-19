import type { ReactNode } from "react";
import useAlert from "../context/useAlert";
import { useSession } from "../context/SessionContext";

interface AudioLockedStateProps {
	children: ReactNode;
}

/**
 * Reuses the original Audio Locked surface on report pages without changing
 * the shared socket or audio controller. Super Admin pages and disconnected or
 * still-checking states continue rendering their existing content.
 */
export default function AudioLockedState({ children }: AudioLockedStateProps) {
	const { identity } = useSession();
	const { isUnlocked, isCheckingAudio, connectionStatus, enableAudio } = useAlert();

	const shouldShowLockedState = identity?.role === "user" &&
		!isUnlocked &&
		!isCheckingAudio &&
		connectionStatus === "connected";

	if (!shouldShowLockedState) return <>{children}</>;

	return (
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
	);
}
