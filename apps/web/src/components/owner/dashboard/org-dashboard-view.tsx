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
import { ArrowRightIcon } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useState } from "react";
import type { DateRangeValue } from "@/components/common/date-range-bar";
import { DateRangeBar } from "@/components/common/date-range-bar";
import { useOrgDashboard } from "@/hooks/use-operations";

export default function OrgDashboardView() {
	const [range, setRange] = useState<DateRangeValue>({});
	const { data, isPending } = useOrgDashboard(range);
	const dashboard = data?.data;

	if (isPending || !dashboard) {
		return (
			<div className="space-y-4">
				<Skeleton className="h-28 w-full" />
				<Skeleton className="h-64 w-full" />
			</div>
		);
	}

	const { kpis, warehouseComparison } = dashboard;

	return (
		<div className="space-y-6">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h1 className="text-2xl font-bold">Organization Overview</h1>
					<p className="text-muted-foreground text-sm">
						Accrual P&amp;L across all warehouses (Gross = ex-GST Sales − COGS;
						Net = Gross − Expenses − Company Damage Loss).
					</p>
				</div>
				<div className="flex flex-wrap gap-2">
					<Link href={"/owner/sales" as Route}>
						<Button size="sm" type="button">
							Dispatch &amp; Sales
						</Button>
					</Link>
					<Link href={"/owner/purchases" as Route}>
						<Button size="sm" type="button" variant="outline">
							Purchases
						</Button>
					</Link>
				</div>
			</div>

			<DateRangeBar onChange={setRange} value={range} />

			<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
				<Card>
					<CardHeader className="pb-2">
						<CardDescription>Sales Revenue (ex-GST)</CardDescription>
						<CardTitle className="text-2xl">
							{formatPaiseToINR(kpis.taxableRevenuePaise)}
						</CardTitle>
						<CardDescription>
							GST: {formatPaiseToINR(kpis.totalGstPaise)} · {kpis.billCount}{" "}
							bill(s)
						</CardDescription>
					</CardHeader>
				</Card>
				<Card>
					<CardHeader className="pb-2">
						<CardDescription>Gross Profit</CardDescription>
						<CardTitle className="text-2xl">
							{formatPaiseToINR(kpis.grossProfitPaise)}
						</CardTitle>
						<CardDescription>
							FIFO COGS: {formatPaiseToINR(kpis.cogsPaise)}
						</CardDescription>
					</CardHeader>
				</Card>
				<Card>
					<CardHeader className="pb-2">
						<CardDescription>Net Profit</CardDescription>
						<CardTitle className="text-2xl">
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
						<CardDescription>FIFO Stock Value</CardDescription>
						<CardTitle className="text-2xl">
							{formatPaiseToINR(kpis.stockValuePaise)}
						</CardTitle>
						<CardDescription>
							Open buckets: {kpis.openBucketsCount}
						</CardDescription>
					</CardHeader>
				</Card>
			</div>

			<div className="grid gap-4 sm:grid-cols-3">
				<Card>
					<CardHeader className="pb-2">
						<CardDescription>Total Market Udhar</CardDescription>
						<CardTitle className="text-xl">
							{formatPaiseToINR(kpis.marketUdharPaise)}
						</CardTitle>
					</CardHeader>
				</Card>
				<Card>
					<CardHeader className="pb-2">
						<CardDescription>Pending Transfer Dues</CardDescription>
						<CardTitle className="text-xl">
							{formatPaiseToINR(kpis.pendingTransferDuePaise)}
						</CardTitle>
						<CardDescription>
							{kpis.pendingTransferCount} internal transfer(s)
						</CardDescription>
					</CardHeader>
				</Card>
				<Card>
					<CardHeader className="pb-2">
						<CardDescription>Pending Settlements</CardDescription>
						<CardTitle className="text-xl">
							{kpis.pendingSettlementsCount}
						</CardTitle>
						<CardDescription>
							<Link className="underline" href={"/owner/settlements" as Route}>
								View settlements
							</Link>
						</CardDescription>
					</CardHeader>
				</Card>
			</div>

			<Card>
				<CardHeader>
					<CardTitle className="text-base">Warehouse Comparison</CardTitle>
					<CardDescription>
						Inter-warehouse transfers are excluded from Revenue and P&amp;L.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>Warehouse</TableHead>
								<TableHead className="text-right">ex-GST Sales</TableHead>
								<TableHead className="text-right">Gross Profit</TableHead>
								<TableHead className="text-right">Net Profit</TableHead>
								<TableHead className="text-right">Stock Value</TableHead>
								<TableHead className="text-right">Market Udhar</TableHead>
								<TableHead className="text-right">Open</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{warehouseComparison.length > 0 ? (
								warehouseComparison.map((wh) => (
									<TableRow
										className={wh.isActive ? undefined : "opacity-60"}
										key={wh.warehouseId}
									>
										<TableCell className="font-medium">
											{wh.name}{" "}
											<Badge className="ml-1" variant="outline">
												{wh.code}
											</Badge>
										</TableCell>
										<TableCell className="text-right">
											{formatPaiseToINR(wh.taxableRevenuePaise)}
										</TableCell>
										<TableCell className="text-right">
											{formatPaiseToINR(wh.grossProfitPaise)}
										</TableCell>
										<TableCell className="text-right font-medium">
											{formatPaiseToINR(wh.netProfitPaise)}
										</TableCell>
										<TableCell className="text-right">
											{formatPaiseToINR(wh.stockValuePaise)}
										</TableCell>
										<TableCell className="text-right">
											{formatPaiseToINR(wh.marketUdharPaise)}
										</TableCell>
										<TableCell className="text-right">
											<Link href={`/warehouse/${wh.warehouseId}` as Route}>
												<Button size="icon-sm" type="button" variant="ghost">
													<ArrowRightIcon className="size-4" />
												</Button>
											</Link>
										</TableCell>
									</TableRow>
								))
							) : (
								<TableRow>
									<TableCell
										className="text-muted-foreground py-8 text-center"
										colSpan={7}
									>
										Create your first warehouse to see comparison metrics.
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
