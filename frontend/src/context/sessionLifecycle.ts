let currentSessionGeneration = 0;

export const getSessionGeneration = (): number => currentSessionGeneration;

export const advanceSessionGeneration = (): number => {
	currentSessionGeneration += 1;
	return currentSessionGeneration;
};

export const isCurrentSessionGeneration = (generation: number): boolean =>
	generation === currentSessionGeneration;

export interface SessionEndedDetail {
	generation: number;
	reason?: string;
	manualLogout?: boolean;
}

export const dispatchSessionEnded = (
	detail: Omit<SessionEndedDetail, "generation"> & { generation?: number } = {}
): void => {
	window.dispatchEvent(new CustomEvent<SessionEndedDetail>("curovox:session-ended", {
		detail: {
			...detail,
			generation: detail.generation ?? currentSessionGeneration,
		},
	}));
};
