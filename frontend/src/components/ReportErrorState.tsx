/**
 * Report-only failure state. It intentionally reuses the existing disconnected
 * screen classes so its typography, scanlines, glow, theme colors, and
 * responsive positioning stay consistent without changing that screen.
 */
export default function ReportErrorState() {
	return (
		<div className="disconnected-screen report-error-screen" role="alert">
			<div className="disconnected-icon" aria-hidden="true">{"\u26A0\uFE0F"}</div>
			<div className="disconnected-title">REPORT GENERATION FAILED</div>
			<div className="disconnected-sub">
				UNABLE TO GENERATE REPORT
				<br />
				PLEASE TRY AGAIN LATER...
			</div>
		</div>
	);
}
