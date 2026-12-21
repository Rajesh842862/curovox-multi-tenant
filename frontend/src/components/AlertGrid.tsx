import type { Alert, Theme } from "../types";
import AlertCard from "./AlertCard";

interface AlertGridProps {
	alerts: Alert[];
	theme: Theme;
	isMobile: boolean;
}

export default function AlertGrid({ alerts, theme, isMobile }: AlertGridProps) {
	const cols = isMobile ? 1 : Math.ceil(Math.sqrt(alerts.length));
	const rows = Math.ceil(alerts.length / cols);

	return (
		<div
			className="alerts-grid"
			style={{
				display: "grid",
				gridTemplateColumns: `repeat(${cols}, 1fr)`,
				gridTemplateRows: isMobile ? "auto" : `repeat(${rows}, 1fr)`,
				overflowY: isMobile ? "auto" : "hidden",
			}}
		>
			{alerts.map((alert) => (
				<AlertCard key={alert.sno} alert={alert} theme={theme} isMobile={isMobile} />
			))}
		</div>
	);
}
