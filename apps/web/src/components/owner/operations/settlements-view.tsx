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
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@godamse/ui/components/dialog";
import { Input } from "@godamse/ui/components/input";
import { Label } from "@godamse/ui/components/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@godamse/ui/components/select";
import { Skeleton } from "@godamse/ui/components/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@godamse/ui/components/table";
import { formatPaiseToINR, rupeesToPaise } from "@godamse/utils";
import { IndianRupeeIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useSettlements, useSubmitSettlement } from "@/hooks/use-operations";
import { useWarehouses } from "@/hooks/use-warehouses";
import { ApiClientError } from "@/lib/api";
import type {
	EmployeeSettlementRecord,
	SettlementStatus,
} from "@/services/operations.service";

const STATUS_VARIANTS: Record<
	SettlementStatus,
	"default" | "outline" | "secondary"
> = {
	SETTLED: "default",
	PARTIAL: "outline",
	PENDING: "secondary",
};

const getErrorMessage = (error: unknown): string =>
	error instanceof ApiClientError ? error.message : "Something went wrong";

export default function SettlementsView() {
	const [warehouseFilter, setWarehouseFilter] = useState("__all__");
	const [statusFilter, setStatusFilter] = useState("__all__");
	const [submitTarget, setSubmitTarget] =
		useState<EmployeeSettlementRecord | null>(null);
	const [cashRupees, setCashRupees] = useState("");
	const [upiRupees, setUpiRupees] = useState("");
	const [utrNote, setUtrNote] = useState("");

	const { data: warehousesData } = useWarehouses({ limit: 50 });
	const warehouses = warehousesData?.data ?? [];
	const warehouseMap = new Map(
		warehouses.map((wh) => [wh._id, `${wh.name} (${wh.code})`])
	);

	const { data, isPending } = useSettlements({
		warehouseId: warehouseFilter === "__all__" ? undefined : warehouseFilter,
		status:
			statusFilter === "__all__"
				? undefined
				: (statusFilter as SettlementStatus),
		limit: 50,
	});
	const submitMutation = useSubmitSettlement();

	const settlements = data?.data ?? [];
	const warehouseLabel =
		warehouseFilter === "__all__"
			? "All Warehouses"
			: (warehouseMap.get(warehouseFilter) ?? "All Warehouses");
	const statusFilterLabel =
		statusFilter === "__all__" ? "All Statuses" : statusFilter;

	const handleSubmitCash = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		if (!submitTarget) {
			return;
		}
		try {
			await submitMutation.mutateAsync({
				id: submitTarget._id,
				payload: {
					cashSubmittedPaise: rupeesToPaise(Number(cashRupees) || 0),
					workerUpiSubmittedPaise: rupeesToPaise(Number(upiRupees) || 0),
					utrNote: utrNote.trim() || undefined,
				},
			});
			toast.success("Settlement submission recorded");
			setSubmitTarget(null);
			setCashRupees("");
			setUpiRupees("");
			setUtrNote("");
		} catch (error) {
			toast.error(getErrorMessage(error));
		}
	};

	return (
		<div className="space-y-4">
			<div>
				<h1 className="text-2xl font-bold">Night Settlements</h1>
				<p className="text-muted-foreground text-sm">
					Reconcile stock (Dispatched − Sold − Damage/Short = Returned) and
					worker hand dues (Cash + Worker UPI + Collections + Recovery).
				</p>
			</div>

			<div className="flex flex-wrap gap-3">
				<Select
					onValueChange={(value) => setWarehouseFilter(value ?? "__all__")}
					value={warehouseFilter}
				>
					<SelectTrigger className="w-56">
						<SelectValue placeholder="All Warehouses">
							{warehouseLabel}
						</SelectValue>
					</SelectTrigger>
					<SelectContent>
						<SelectItem value="__all__">All Warehouses</SelectItem>
						{warehouses.map((wh) => (
							<SelectItem key={wh._id} value={wh._id}>
								{wh.name} ({wh.code})
							</SelectItem>
						))}
					</SelectContent>
				</Select>
				<Select
					onValueChange={(value) => setStatusFilter(value ?? "__all__")}
					value={statusFilter}
				>
					<SelectTrigger className="w-40">
						<SelectValue placeholder="All Statuses">
							{statusFilterLabel}
						</SelectValue>
					</SelectTrigger>
					<SelectContent>
						<SelectItem value="__all__">All Statuses</SelectItem>
						<SelectItem value="PENDING">PENDING</SelectItem>
						<SelectItem value="PARTIAL">PARTIAL</SelectItem>
						<SelectItem value="SETTLED">SETTLED</SelectItem>
					</SelectContent>
				</Select>
			</div>

			<Card>
				<CardHeader>
					<CardTitle className="text-base">Employee Settlements</CardTitle>
					<CardDescription>
						Generated automatically when a worker&apos;s shift is closed.
					</CardDescription>
				</CardHeader>
				<CardContent>
					{isPending ? (
						<Skeleton className="h-40 w-full" />
					) : (
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Date</TableHead>
									<TableHead>Employee</TableHead>
									<TableHead>Warehouse</TableHead>
									<TableHead className="text-right">Stock (D/S/R/L)</TableHead>
									<TableHead className="text-right">Expected</TableHead>
									<TableHead className="text-right">Submitted</TableHead>
									<TableHead className="text-right">Due</TableHead>
									<TableHead>Status</TableHead>
									<TableHead className="text-right">Action</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{settlements.length > 0 ? (
									settlements.map((row) => (
										<TableRow key={row._id}>
											<TableCell>{row.settlementDate}</TableCell>
											<TableCell className="font-medium">
												{row.employeeName}
											</TableCell>
											<TableCell>
												{row.warehouse?.code ?? row.warehouseId}
											</TableCell>
											<TableCell className="text-right text-xs">
												{row.qtyDispatched}/{row.qtySold}/{row.qtyReturned}/
												{row.qtyDamaged + row.qtyShort}
											</TableCell>
											<TableCell className="text-right font-medium">
												{formatPaiseToINR(row.expectedAmountPaise)}
											</TableCell>
											<TableCell className="text-right">
												{formatPaiseToINR(
													row.cashSubmittedPaise + row.workerUpiSubmittedPaise
												)}
											</TableCell>
											<TableCell className="text-right font-medium">
												{formatPaiseToINR(row.shortageAmountPaise)}
											</TableCell>
											<TableCell>
												<Badge variant={STATUS_VARIANTS[row.status]}>
													{row.status}
												</Badge>
											</TableCell>
											<TableCell className="text-right">
												{row.status === "SETTLED" ? null : (
													<Button
														onClick={() => setSubmitTarget(row)}
														size="icon-sm"
														title="Submit cash / UPI"
														type="button"
														variant="ghost"
													>
														<IndianRupeeIcon className="size-4" />
													</Button>
												)}
											</TableCell>
										</TableRow>
									))
								) : (
									<TableRow>
										<TableCell
											className="text-muted-foreground py-8 text-center"
											colSpan={9}
										>
											No settlements yet. Close an open shift in Dispatch &amp;
											Sales.
										</TableCell>
									</TableRow>
								)}
							</TableBody>
						</Table>
					)}
				</CardContent>
			</Card>

			<Dialog
				onOpenChange={(open) => {
					if (!open) {
						setSubmitTarget(null);
					}
				}}
				open={Boolean(submitTarget)}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>
							Record Settlement — {submitTarget?.employeeName}
						</DialogTitle>
						<DialogDescription>
							Pending hand due:{" "}
							{formatPaiseToINR(submitTarget?.shortageAmountPaise ?? 0)}
						</DialogDescription>
					</DialogHeader>
					<form className="space-y-4" onSubmit={handleSubmitCash}>
						<div className="grid gap-3 sm:grid-cols-2">
							<div className="space-y-1.5">
								<Label htmlFor="set-cash">Cash Submitted (₹)</Label>
								<Input
									id="set-cash"
									min={0}
									onChange={(e) => setCashRupees(e.target.value)}
									placeholder="0.00"
									step="0.01"
									type="number"
									value={cashRupees}
								/>
							</div>
							<div className="space-y-1.5">
								<Label htmlFor="set-upi">Worker UPI Submitted (₹)</Label>
								<Input
									id="set-upi"
									min={0}
									onChange={(e) => setUpiRupees(e.target.value)}
									placeholder="0.00"
									step="0.01"
									type="number"
									value={upiRupees}
								/>
							</div>
						</div>
						<div className="space-y-1.5">
							<Label htmlFor="set-utr">UTR / Note (optional)</Label>
							<Input
								id="set-utr"
								onChange={(e) => setUtrNote(e.target.value)}
								placeholder="UTR reference..."
								value={utrNote}
							/>
						</div>
						<DialogFooter>
							<Button
								onClick={() => setSubmitTarget(null)}
								type="button"
								variant="outline"
							>
								Cancel
							</Button>
							<Button disabled={submitMutation.isPending} type="submit">
								{submitMutation.isPending ? "Saving..." : "Save Submission"}
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>
		</div>
	);
}
