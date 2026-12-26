"use client";

import { Button } from "@godamse/ui/components/button";
import { Input } from "@godamse/ui/components/input";
import { getTodayDateKey, toBusinessDateKey } from "@godamse/utils";

export type DateRangeValue = {
	fromDate?: string;
	toDate?: string;
};

type DateRangeBarProps = {
	onChange: (next: DateRangeValue) => void;
	value: DateRangeValue;
};

const getOffsetDateKey = (daysAgo: number): string => {
	const d = new Date();
	d.setDate(d.getDate() - daysAgo);
	return toBusinessDateKey(d);
};

export function DateRangeBar({ onChange, value }: DateRangeBarProps) {
	const today = getTodayDateKey();
	const last7 = getOffsetDateKey(6);
	const last30 = getOffsetDateKey(29);

	const isAll = !(value.fromDate || value.toDate);
	const isToday = value.fromDate === today && value.toDate === today;
	const is7d = value.fromDate === last7 && value.toDate === today;
	const is30d = value.fromDate === last30 && value.toDate === today;

	return (
		<div className="flex flex-wrap items-center gap-2">
			<Button
				onClick={() => onChange({})}
				size="sm"
				type="button"
				variant={isAll ? "default" : "outline"}
			>
				All Time
			</Button>
			<Button
				onClick={() => onChange({ fromDate: today, toDate: today })}
				size="sm"
				type="button"
				variant={isToday ? "default" : "outline"}
			>
				Today
			</Button>
			<Button
				onClick={() => onChange({ fromDate: last7, toDate: today })}
				size="sm"
				type="button"
				variant={is7d ? "default" : "outline"}
			>
				7 Days
			</Button>
			<Button
				onClick={() => onChange({ fromDate: last30, toDate: today })}
				size="sm"
				type="button"
				variant={is30d ? "default" : "outline"}
			>
				30 Days
			</Button>
			<Input
				aria-label="From date"
				className="w-36"
				onChange={(e) =>
					onChange({ ...value, fromDate: e.target.value || undefined })
				}
				type="date"
				value={value.fromDate ?? ""}
			/>
			<Input
				aria-label="To date"
				className="w-36"
				onChange={(e) =>
					onChange({ ...value, toDate: e.target.value || undefined })
				}
				type="date"
				value={value.toDate ?? ""}
			/>
		</div>
	);
}
