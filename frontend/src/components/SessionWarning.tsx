import { useEffect, useState } from "react";
import { useSession } from "../context/SessionContext";
import { frontendEnvironment } from "../config/environment";
import { getLoginPath } from "../auth/loginRoutes";

const WARNING_WINDOW_MS = frontendEnvironment.sessionWarningMinutes * 60 * 1000;

const formatRemaining = (milliseconds: number): string => {
	const totalSeconds = Math.max(0, Math.ceil(milliseconds / 1000));
	const minutes = Math.floor(totalSeconds / 60);
	return `${minutes}:${String(totalSeconds % 60).padStart(2, "0")}`;
};

export default function SessionWarning() {
	const { expiresAt, identity } = useSession();
	const [now, setNow] = useState(0);

	useEffect(() => {
		if (!expiresAt) return;
		const update = () => setNow(Date.now());
		const initialUpdate = window.setTimeout(update, 0);
		const timer = window.setInterval(update, 1000);
		return () => {
			window.clearTimeout(initialUpdate);
			window.clearInterval(timer);
		};
	}, [expiresAt]);

	const remaining = expiresAt && now > 0 ? expiresAt.getTime() - now : null;
	if (remaining === null || remaining > WARNING_WINDOW_MS || remaining <= 0) return null;

	return (
		<div
			role="status"
			aria-live="polite"
			style={{
				position: "fixed",
				top: 12,
				left: "50%",
				transform: "translateX(-50%)",
				zIndex: 2000,
				maxWidth: "calc(100vw - 24px)",
				padding: "10px 16px",
				borderRadius: 8,
				background: "var(--primary-color, #1677ff)",
				color: "#fff",
				boxShadow: "0 4px 16px rgba(0,0,0,.2)",
			}}
		>
			<span>Session expires in {formatRemaining(remaining)}.</span>{" "}
			<button
				type="button"
				onClick={() => window.location.assign(getLoginPath(identity))}
				style={{
					marginLeft: 8,
					border: "1px solid rgba(255,255,255,.7)",
					borderRadius: 5,
					padding: "3px 8px",
					background: "transparent",
					color: "inherit",
					cursor: "pointer",
				}}
			>
				Sign in again
			</button>
		</div>
	);
}
