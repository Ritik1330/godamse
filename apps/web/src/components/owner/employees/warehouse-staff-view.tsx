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
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from "@godamse/ui/components/sheet";
import { Skeleton } from "@godamse/ui/components/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@godamse/ui/components/table";
import {
	Tabs,
	TabsContent,
	TabsList,
	TabsTrigger,
} from "@godamse/ui/components/tabs";
import { ArrowLeftIcon, HistoryIcon } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useState } from "react";
import {
	useEmployeeWarehouseHistory,
	useWarehouseStaff,
} from "@/hooks/use-employees";
import { useWarehouses } from "@/hooks/use-warehouses";
import type { WarehouseStaffRecord } from "@/services/employee.service";

type WarehouseStaffViewProps = {
	warehouseId: string;
};

const formatDate = (value?: string | null): string => {
	if (!value) {
		return "—";
	}

	return new Date(value).toLocaleDateString("en-IN", {
		day: "2-digit",
		month: "short",
		year: "numeric",
	});
};

export default function WarehouseStaffView({
	warehouseId,
}: WarehouseStaffViewProps) {
	const [selectedStaff, setSelectedStaff] =
		useState<WarehouseStaffRecord | null>(null);

	const { data: warehousesData } = useWarehouses({
		includeInactive: true,
		limit: 50,
	});
	const warehouse = warehousesData?.data.find((wh) => wh._id === warehouseId);

	const { data: activeData, isPending: isActivePending } = useWarehouseStaff(
		warehouseId,
		"active"
	);
	const { data: pastData, isPending: isPastPending } = useWarehouseStaff(
		warehouseId,
		"past"
	);
	const { data: historyData, isPending: isHistoryPending } =
		useEmployeeWarehouseHistory(
			selectedStaff?.employeeId ?? "",
			warehouseId,
			Boolean(selectedStaff)
		);

	const activeStaff = activeData?.data ?? [];
	const pastStaff = pastData?.data ?? [];
	const history = historyData?.data;

	const renderTable = (
		rows: WarehouseStaffRecord[],
		isPending: boolean,
		emptyText: string,
		showUnassigned: boolean
	) => {
		if (isPending) {
			return <Skeleton className="h-36 w-full" />;
		}

		return (
			<Table>
				<TableHeader>
					<TableRow>
						<TableHead>Employee</TableHead>
						<TableHead>Role</TableHead>
						<TableHead>Assigned</TableHead>
						{showUnassigned ? <TableHead>Unassigned</TableHead> : null}
						<TableHead className="text-right">History</TableHead>
					</TableRow>
				</TableHeader>
				<TableBody>
					{rows.length > 0 ? (
						rows.map((row) => (
							<TableRow key={row._id}>
								<TableCell className="font-medium">
									{row.employee?.name ?? row.employeeId}
									{row.isActive ? null : (
										<Badge className="ml-2" variant="secondary">
											Transferred
										</Badge>
									)}
								</TableCell>
								<TableCell>
									<Badge variant="outline">{row.role}</Badge>
								</TableCell>
								<TableCell>{formatDate(row.assignedAt)}</TableCell>
								{showUnassigned ? (
									<TableCell>{formatDate(row.unassignedAt)}</TableCell>
								) : null}
								<TableCell className="text-right">
									<Button
										onClick={() => setSelectedStaff(row)}
										size="sm"
										type="button"
										variant="outline"
									>
										<HistoryIcon className="mr-1.5 size-3.5" />
										View History
									</Button>
								</TableCell>
							</TableRow>
						))
					) : (
						<TableRow>
							<TableCell
								className="text-muted-foreground py-8 text-center"
								colSpan={showUnassigned ? 5 : 4}
							>
								{emptyText}
							</TableCell>
						</TableRow>
					)}
				</TableBody>
			</Table>
		);
	};

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center gap-3">
				<Link href={"/owner/warehouses" as Route}>
					<Button size="icon-sm" type="button" variant="outline">
						<ArrowLeftIcon className="size-4" />
					</Button>
				</Link>
				<div>
					<h1 className="text-2xl font-bold">
						{warehouse ? `${warehouse.name} Staff` : "Warehouse Staff"}
					</h1>
					<p className="text-muted-foreground text-sm">
						Active staff for morning dispatch and historical records for past or
						transferred workers.
					</p>
				</div>
			</div>

			<Tabs defaultValue="active">
				<TabsList>
					<TabsTrigger value="active">
						Active ({activeStaff.length})
					</TabsTrigger>
					<TabsTrigger value="past">
						Past / Transferred ({pastStaff.length})
					</TabsTrigger>
				</TabsList>

				<TabsContent className="pt-2" value="active">
					<Card>
						<CardHeader>
							<CardTitle className="text-base">Active Staff</CardTitle>
							<CardDescription>
								Currently assigned workers and managers available for dispatch.
							</CardDescription>
						</CardHeader>
						<CardContent>
							{renderTable(
								activeStaff,
								isActivePending,
								"No active staff assigned to this warehouse.",
								false
							)}
						</CardContent>
					</Card>
				</TabsContent>

				<TabsContent className="pt-2" value="past">
					<Card>
						<CardHeader>
							<CardTitle className="text-base">
								Past / Transferred Staff
							</CardTitle>
							<CardDescription>
								Historical staff records preserved for past buckets, sales,
								collections, and settlements.
							</CardDescription>
						</CardHeader>
						<CardContent>
							{renderTable(
								pastStaff,
								isPastPending,
								"No past or transferred staff for this warehouse.",
								true
							)}
						</CardContent>
					</Card>
				</TabsContent>
			</Tabs>

			<Sheet
				onOpenChange={(open) => {
					if (!open) {
						setSelectedStaff(null);
					}
				}}
				open={Boolean(selectedStaff)}
			>
				<SheetContent className="overflow-y-auto sm:max-w-lg">
					<SheetHeader>
						<SheetTitle>
							{selectedStaff?.employee?.name ?? "Employee"} — Warehouse History
						</SheetTitle>
						<SheetDescription>
							Past buckets, sales, credit collections, and settlements at{" "}
							{warehouse?.name ?? "this warehouse"}.
						</SheetDescription>
					</SheetHeader>
					<div className="space-y-4 p-4">
						{isHistoryPending || !history ? (
							<Skeleton className="h-40 w-full" />
						) : (
							<>
								<Card>
									<CardHeader className="pb-2">
										<CardTitle className="text-sm">Summary</CardTitle>
									</CardHeader>
									<CardContent className="grid grid-cols-2 gap-3 text-sm">
										<div>
											<p className="text-muted-foreground text-xs">Buckets</p>
											<p className="font-semibold">{history.buckets.length}</p>
										</div>
										<div>
											<p className="text-muted-foreground text-xs">Sales</p>
											<p className="font-semibold">{history.sales.length}</p>
										</div>
										<div>
											<p className="text-muted-foreground text-xs">
												Collections
											</p>
											<p className="font-semibold">
												{history.collections.length}
											</p>
										</div>
										<div>
											<p className="text-muted-foreground text-xs">
												Settlements
											</p>
											<p className="font-semibold">
												{history.settlements.length}
											</p>
										</div>
									</CardContent>
								</Card>

								<Card>
									<CardHeader className="pb-2">
										<CardTitle className="text-sm">
											Assignment Timeline
										</CardTitle>
									</CardHeader>
									<CardContent className="space-y-2 text-sm">
										{history.assignments.map((row) => (
											<div
												className="flex items-center justify-between border-b pb-2 last:border-0 last:pb-0"
												key={row._id}
											>
												<Badge variant="outline">{row.role}</Badge>
												<span className="text-muted-foreground text-xs">
													{formatDate(row.assignedAt)} →{" "}
													{row.isActive
														? "Present"
														: formatDate(row.unassignedAt)}
												</span>
											</div>
										))}
									</CardContent>
								</Card>
							</>
						)}
					</div>
				</SheetContent>
			</Sheet>
		</div>
	);
}
