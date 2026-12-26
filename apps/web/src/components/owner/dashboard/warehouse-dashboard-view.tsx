"use client";

import { Badge } from "@godamse/ui/components/badge";
import { Button } from "@godamse/ui/components/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@godamse/ui/components/card";
import { Skeleton } from "@godamse/ui/components/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@godamse/ui/components/table";
import { formatPaiseToINR } from "@godamse/utils";
import { ArrowLeftIcon } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useState } from "react";
import type { DateRangeValue } from "@/components/common/date-range-bar";
import { DateRangeBar } from "@/components/common/date-range-bar";
import { useWarehouseDashboard } from "@/hooks/use-operations";

type WarehouseDashboardViewProps = {
	warehouseId: string;
};

export default function WarehouseDashboardView({
	warehouseId,
}: WarehouseDashboardViewProps) {
	const [range, setRange] = useState<DateRangeValue>({});
	const { data, isPending } = useWarehouseDashboard(warehouseId, range);
	const dashboard = data?.data;

	if (isPending || !dashboard) {
		return <Skeleton className="h-64 w-full" />;
	}

	const { kpis, openBucketsCount, pendingSettlements, warehouse } = dashboard;

	return (
		<div className="space-y-6">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="flex items-center gap-3">
					<Link href={"/owner/warehouses" as Route}>
						<Button size="icon-sm" type="button" variant="outline">
							<ArrowLeftIcon className="size-4" />
						</Button>
					</Link>
					<div>
						<h1 className="text-2xl font-bold">
							{warehouse.name} <Badge variant="outline">{warehouse.code}</Badge>
						</h1>
						<p className="text-muted-foreground text-sm">
							Warehouse-level sales, accrual P&amp;L, stock valuation, and
							pending settlements.
						</p>
					</div>
				</div>
				<div className="flex flex-wrap gap-2">
					<Link href={`/warehouse/${warehouseId}/stock` as Route}>
						<Button size="sm" type="button" variant="outline">
							Stock &amp; FIFO
						</Button>
					</Link>
					<Link href={`/warehouse/${warehouseId}/employees` as Route}>
						<Button size="sm" type="button" variant="outline">
							Staff (Active/Past)
						</Button>
					</Link>
				</div>
			</div>

			<DateRangeBar onChange={setRange} value={range} />

			<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
				<Card>
					<CardHeader className="pb-2">
						<CardDescription>Sales (ex-GST)</CardDescription>
						<CardTitle className="text-2xl">
							{formatPaiseToINR(kpis.taxableRevenuePaise)}
						</CardTitle>
						<CardDescription>{kpis.billCount} bill(s)</CardDescription>
					</CardHeader>
				</Card>
				<Card>
					<CardHeader className="pb-2">
						<CardDescription>Gross / Net Profit</CardDescription>
						<CardTitle className="text-xl">
							{formatPaiseToINR(kpis.grossProfitPaise)} /{" "}
							{formatPaiseToINR(kpis.netProfitPaise)}
						</CardTitle>
						<CardDescription>
							Exp: {formatPaiseToINR(kpis.expensesPaise)} · Loss:{" "}
							{formatPaiseToINR(kpis.companyLossPaise)}
						</CardDescription>
					</CardHeader>
				</Card>
				<Card>
					<CardHeader className="pb-2">
						<CardDescription>Available Stock Value</CardDescription>
						<CardTitle className="text-2xl">
							{formatPaiseToINR(kpis.stockValuePaise)}
						</CardTitle>
						<CardDescription>
							{kpis.stockQtyRemaining} packs · {openBucketsCount} open bucket(s)
						</CardDescription>
					</CardHeader>
				</Card>
				<Card>
					<CardHeader className="pb-2">
						<CardDescription>Market Udhar</CardDescription>
						<CardTitle className="text-2xl">
							{formatPaiseToINR(kpis.marketUdharPaise)}
						</CardTitle>
						<CardDescription>
							Damage: {kpis.qtyDamaged} · Short: {kpis.qtyShort}
						</CardDescription>
					</CardHeader>
				</Card>
			</div>

			<Card>
				<CardHeader>
					<CardTitle className="text-base">Pending Settlements</CardTitle>
					<CardDescription>
						Workers with unpaid Cash / Personal UPI / recovery dues.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>Date</TableHead>
								<TableHead>Employee</TableHead>
								<TableHead className="text-right">Expected</TableHead>
								<TableHead className="text-right">Due</TableHead>
								<TableHead>Status</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{pendingSettlements.length > 0 ? (
								pendingSettlements.map((row) => (
									<TableRow key={row._id}>
										<TableCell>{row.settlementDate}</TableCell>
										<TableCell className="font-medium">
											{row.employeeName}
										</TableCell>
										<TableCell className="text-right">
											{formatPaiseToINR(row.expectedAmountPaise)}
										</TableCell>
										<TableCell className="text-right font-medium">
											{formatPaiseToINR(row.shortageAmountPaise)}
										</TableCell>
										<TableCell>
											<Badge variant="secondary">{row.status}</Badge>
										</TableCell>
									</TableRow>
								))
							) : (
								<TableRow>
									<TableCell
										className="text-muted-foreground py-8 text-center"
										colSpan={5}
									>
										All settlements cleared for this warehouse.
									</TableCell>
								</TableRow>
							)}
						</TableBody>
					</Table>
				</CardContent>
			</Card>
		</div>
	);
}
