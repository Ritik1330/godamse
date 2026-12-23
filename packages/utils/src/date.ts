import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";

export const BUSINESS_TIMEZONE = "Asia/Kolkata";
const DATE_KEY_PATTERN = /^\d{4}-\d{2}-\d{2}$/u;

export const toBusinessDateKey = (
	date: Date | number | string = new Date()
): string => {
	const tzDate = new TZDate(new Date(date), BUSINESS_TIMEZONE);
	return format(tzDate, "yyyy-MM-dd");
};

export const getTodayDateKey = (): string => toBusinessDateKey(new Date());

export const isValidDateKey = (value: string): boolean =>
	DATE_KEY_PATTERN.test(value);
