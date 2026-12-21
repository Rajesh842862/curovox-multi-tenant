interface MonitorStateProps {
	state: "select-client" | "disconnected" | "audio-checking" | "audio-locked";
	enableAudio: () => void;
}

export default function MonitorState({ state, enableAudio }: MonitorStateProps) {
	if (state === "select-client") {
		return (
			<div className="disconnected-screen">
				<div className="disconnected-title">SELECT CLIENT</div>
				<div className="disconnected-sub">Choose an active client to begin monitoring.</div>
			</div>
		);
	}

	if (state === "disconnected") {
		return (
			<div className="disconnected-screen">
				<div className="disconnected-icon">{"\u26A1"}</div>
				<div className="disconnected-title">SERVER DISCONNECTED</div>
				<div className="disconnected-sub">
					CONNECTION LOST
					<br />
					ATTEMPTING TO RECONNECT...
				</div>
			</div>
		);
	}

	if (state === "audio-checking") {
		return <div className="idle-container fade-animation" aria-busy="true" />;
	}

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
