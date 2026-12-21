const DATE_ONLY_PATTERN = /^\d{4}-\d{2}-\d{2}$/;

export const isValidReportDate = (value: unknown): value is string => {
	if (typeof value !== "string" || !DATE_ONLY_PATTERN.test(value)) return false;
	const parsed = new Date(`${value}T00:00:00.000Z`);
	return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
};

export const isReportDateRangeValid = (fromDate: unknown, toDate: unknown): fromDate is string =>
	isValidReportDate(fromDate) && isValidReportDate(toDate) && fromDate <= toDate;
