export function formatDate(value: string): string {
	const match = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
	return match ? `${match[3]}-${match[2]}-${match[1]}` : value || "-";
}

export function formatTime(value: string): string {
	const match = value.match(/(?:^|T|\s)(\d{1,2}):(\d{2}):(\d{2})(?:\s*([AP]M))?/i);
	if (!match) return value || "-";
	const rawHour = Number(match[1]);
	if (rawHour > 23 || Number(match[2]) > 59 || Number(match[3]) > 59) return value;
	const hour = match[4] ? rawHour % 12 || 12 : rawHour % 12 || 12;
	const suffix = match[4]?.toUpperCase() ?? (rawHour >= 12 ? "PM" : "AM");
	return `${String(hour).padStart(2, "0")}:${match[2]}:${match[3]} ${suffix}`;
}

export function formatDateTime(value: string): string {
	const dateMatch = value.match(/^(\d{4})-(\d{2})-(\d{2})/);
	const timeMatch = value.match(/(?:T|\s)(\d{1,2}):(\d{2}):(\d{2})(?:\s*([AP]M))?/i);
	if (!dateMatch || !timeMatch) return value || "-";
	return `${formatDate(`${dateMatch[1]}-${dateMatch[2]}-${dateMatch[3]}`)} ${formatTime(timeMatch[0])}`;
}

export function formatDuration(seconds: number | null): string {
	if (seconds === null) return "Running ⏳";
	if (!Number.isFinite(seconds) || seconds < 0) return "-";
	const hours = Math.floor(seconds / 3600);
	const minutes = Math.floor((seconds % 3600) / 60);
	const remainingSeconds = Math.floor(seconds % 60);
	return `${String(hours).padStart(2, "0")}:${String(minutes).padStart(2, "0")}:${String(remainingSeconds).padStart(2, "0")}`;
}

export function placeDisplayFormat(room: string, placeType: string): string {
	if (placeType.trim().toLowerCase() !== "room") return room.toUpperCase() || "-";
	const withoutLetters = room.replace(/^[A-Za-z]+/, "");
	return withoutLetters.replace(/^0+/, "") || "0";
}
