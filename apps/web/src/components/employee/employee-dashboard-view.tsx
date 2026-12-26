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
import {
	formatPackQuantity,
	formatPaiseToINR,
	rupeesToPaise,
} from "@godamse/utils";
import {
	ExternalLinkIcon,
	IndianRupeeIcon,
	MessageCircleIcon,
	ReceiptIcon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { CreateSaleDialog } from "@/components/owner/sales/create-sale-dialog";
import {
	useCreateCollection,
	useEmployeeDashboard,
} from "@/hooks/use-operations";
import { useBuckets } from "@/hooks/use-sales";
import { ApiClientError } from "@/lib/api";
import type { CollectionPaymentMode } from "@/services/operations.service";
import type {
	EmployeeBucketRecord,
	SaleRecord,
} from "@/services/sales.service";

const MODE_LABELS: Record<CollectionPaymentMode, string> = {
	CASH: "Cash (Add to my due)",
	WORKER_UPI: "Personal UPI (Add to my due)",
	WAREHOUSE_UPI: "Warehouse UPI (Direct)",
};

type UdharEntry = {
	balancePaise: number;
	customer: { shopName: string } | null;
	customerId: string;
	warehouseId: string;
};

type EmployeeDashboardViewProps = {
	section?: "overview" | "udhar" | "bills";
};

type RecentBillRow = {
	_id: string;
	billNo: string;
	billToken: string;
	customerShopName: string;
	saleDate: string;
	share: { whatsappUrl: string };
	totalAmountPaise: number;
};

function RecentBillsCard({ bills }: { bills: RecentBillRow[] }) {
	return (
		<Card>
			<CardHeader>
				<CardTitle className="text-base">Recent Bills</CardTitle>
			</CardHeader>
			<CardContent>
				<Table>
					<TableHeader>
						<TableRow>
							<TableHead>Bill</TableHead>
							<TableHead>Shop</TableHead>
							<TableHead className="text-right">Total</TableHead>
							<TableHead className="text-right">Actions</TableHead>
						</TableRow>
					</TableHeader>
					<TableBody>
						{bills.length > 0 ? (
							bills.map((bill) => (
								<TableRow key={bill._id}>
									<TableCell className="font-medium">
										{bill.billNo}{" "}
										<Badge className="ml-1" variant="outline">
											{bill.saleDate}
										</Badge>
									</TableCell>
									<TableCell>{bill.customerShopName}</TableCell>
									<TableCell className="text-right">
										{formatPaiseToINR(bill.totalAmountPaise)}
									</TableCell>
									<TableCell className="space-x-1 text-right">
										<Link
											href={`/i/${bill.billToken}`}
											rel="noopener noreferrer"
											target="_blank"
										>
											<Button
												size="icon-sm"
												title="Printable invoice"
												type="button"
												variant="ghost"
											>
												<ExternalLinkIcon className="size-4" />
											</Button>
										</Link>
										<a
											href={bill.share.whatsappUrl}
											rel="noopener noreferrer"
											target="_blank"
										>
											<Button
												size="icon-sm"
												title="Share on WhatsApp"
												type="button"
												variant="ghost"
											>
												<MessageCircleIcon className="size-4" />
											</Button>
										</a>
									</TableCell>
								</TableRow>
							))
						) : (
							<TableRow>
								<TableCell
									className="text-muted-foreground py-6 text-center"
									colSpan={4}
								>
									No bills yet.
								</TableCell>
							</TableRow>
						)}
					</TableBody>
				</Table>
			</CardContent>
		</Card>
	);
}

export default function EmployeeDashboardView({
	section = "overview",
}: EmployeeDashboardViewProps) {
	const { data, isError, isPending, error } = useEmployeeDashboard();
	const collectMutation = useCreateCollection();
	const [collectTarget, setCollectTarget] = useState<UdharEntry | null>(null);
	const [saleBucket, setSaleBucket] = useState<EmployeeBucketRecord | null>(
		null
	);
	const [amountRupees, setAmountRupees] = useState("");
	const [mode, setMode] = useState<CollectionPaymentMode>("CASH");
	const [note, setNote] = useState("");

	const dashboard = data?.data;
	const { data: openBucketListData } = useBuckets(
		{
			employeeId: dashboard?.employee._id,
			status: "OPEN",
			limit: 1,
		},
		Boolean(dashboard?.employee._id)
	);
	const fullOpenBucket = openBucketListData?.data[0] ?? null;

	const handleSaleCreated = (sale: SaleRecord) => {
		toast.success(`Bill ${sale.billNo} created — share on WhatsApp below`);
	};

	const handleCollect = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		if (!(collectTarget && dashboard)) {
			return;
		}
		const rupees = amountRupees
			? Number(amountRupees)
			: collectTarget.balancePaise / 100;
		try {
			await collectMutation.mutateAsync({
				warehouseId: collectTarget.warehouseId,
				customerId: collectTarget.customerId,
				employeeId: dashboard.employee._id,
				amountPaise: rupeesToPaise(rupees),
				paymentMode: mode,
				note: note.trim() || undefined,
				clientRequestId: crypto.randomUUID(),
			});
			toast.success("Udhar collection recorded");
			setCollectTarget(null);
			setAmountRupees("");
			setNote("");
		} catch (err) {
			toast.error(
				err instanceof ApiClientError ? err.message : "Collection failed"
			);
		}
	};

	if (isPending) {
		return (
			<div className="mx-auto max-w-4xl space-y-4 p-4 sm:p-6">
				<Skeleton className="h-32 w-full" />
				<Skeleton className="h-64 w-full" />
			</div>
		);
	}

	if (isError || !dashboard) {
		return (
			<div className="mx-auto max-w-md p-8 text-center">
				<h1 className="text-xl font-bold">Employee Dashboard Unavailable</h1>
				<p className="text-muted-foreground mt-2 text-sm">
					{error instanceof ApiClientError
						? error.message
						: "Link this login to an Employee profile first."}
				</p>
			</div>
		);
	}

	const showOverview = section === "overview";
	const showUdhar = section === "overview" || section === "udhar";
	const showBills = section === "overview" || section === "bills";

	return (
		<div className="w-full space-y-6">
			<div>
				<h1 className="text-2xl font-bold">
					Namaste, {dashboard.employee.name}
				</h1>
				<p className="text-muted-foreground text-sm">
					Today&apos;s bucket, collections, and market udhar (
					{dashboard.statDate}).
				</p>
			</div>

			{showOverview ? (
				<>
					<div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
						<Card>
							<CardHeader className="pb-2">
								<CardDescription>Today&apos;s Sales</CardDescription>
								<CardTitle className="text-2xl">
									{formatPaiseToINR(dashboard.today.totalRevenuePaise)}
								</CardTitle>
								<CardDescription>
									{dashboard.today.billCount} bill(s)
								</CardDescription>
							</CardHeader>
						</Card>
						<Card>
							<CardHeader className="pb-2">
								<CardDescription>Cash / Worker UPI</CardDescription>
								<CardTitle className="text-lg">
									{formatPaiseToINR(dashboard.today.cashPaise)} /{" "}
									{formatPaiseToINR(dashboard.today.workerUpiPaise)}
								</CardTitle>
							</CardHeader>
						</Card>
						<Card>
							<CardHeader className="pb-2">
								<CardDescription>Credit Collected Today</CardDescription>
								<CardTitle className="text-2xl">
									{formatPaiseToINR(dashboard.today.creditCollectedPaise)}
								</CardTitle>
							</CardHeader>
						</Card>
						<Card>
							<CardHeader className="pb-2">
								<CardDescription>Due to Submit Today</CardDescription>
								<CardTitle className="text-2xl">
									{formatPaiseToINR(dashboard.today.dueToSubmitPaise)}
								</CardTitle>
							</CardHeader>
						</Card>
					</div>

					<Card>
						<CardHeader className="flex flex-row items-center justify-between gap-2">
							<CardTitle className="text-base">Active Bucket Stock</CardTitle>
							{fullOpenBucket ? (
								<Button
									onClick={() => setSaleBucket(fullOpenBucket)}
									size="sm"
									type="button"
								>
									<ReceiptIcon className="mr-1.5 size-4" />
									New Sale
								</Button>
							) : null}
						</CardHeader>
						<CardContent>
							{dashboard.openBucket ? (
								<div className="space-y-2 text-sm">
									{dashboard.openBucket.items.map((item) => (
										<div
											className="flex items-center justify-between border-b pb-2 last:border-0 last:pb-0"
											key={item.productId}
										>
											<span className="font-medium">{item.productName}</span>
											<span>
												{formatPackQuantity(
													item.qtyRemaining,
													item.packUnit,
													item.subUnit,
													item.unitsPerPack
												)}{" "}
												left
											</span>
										</div>
									))}
								</div>
							) : (
								<p className="text-muted-foreground text-sm">
									No active open bucket right now.
								</p>
							)}
						</CardContent>
					</Card>
				</>
			) : null}

			{showUdhar ? (
				<Card>
					<CardHeader>
						<CardTitle className="text-base">Mera Market Udhar</CardTitle>
						<CardDescription>
							Shops assigned to your route with pending udhar.
						</CardDescription>
					</CardHeader>
					<CardContent>
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Shop</TableHead>
									<TableHead className="text-right">Pending Udhar</TableHead>
									<TableHead className="text-right">Action</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{dashboard.marketUdhar.length > 0 ? (
									dashboard.marketUdhar.map((row) => (
										<TableRow key={row._id}>
											<TableCell className="font-medium">
												{row.customer?.shopName ?? row.customerId}
											</TableCell>
											<TableCell className="text-right font-semibold">
												{formatPaiseToINR(row.balancePaise)}
											</TableCell>
											<TableCell className="text-right">
												<Button
													onClick={() => setCollectTarget(row)}
													size="sm"
													type="button"
													variant="outline"
												>
													<IndianRupeeIcon className="mr-1 size-3.5" />
													Collect
												</Button>
											</TableCell>
										</TableRow>
									))
								) : (
									<TableRow>
										<TableCell
											className="text-muted-foreground py-6 text-center"
											colSpan={3}
										>
											No pending market udhar on your route.
										</TableCell>
									</TableRow>
								)}
							</TableBody>
						</Table>
					</CardContent>
				</Card>
			) : null}

			{showBills ? <RecentBillsCard bills={dashboard.recentBills} /> : null}

			<Dialog
				onOpenChange={(open) => {
					if (!open) {
						setCollectTarget(null);
					}
				}}
				open={Boolean(collectTarget)}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>
							Collect Udhar — {collectTarget?.customer?.shopName}
						</DialogTitle>
						<DialogDescription>
							Pending balance:{" "}
							{formatPaiseToINR(collectTarget?.balancePaise ?? 0)}
						</DialogDescription>
					</DialogHeader>
					<form className="space-y-4" onSubmit={handleCollect}>
						<div className="space-y-1.5">
							<Label htmlFor="col-amt">Amount (₹)</Label>
							<Input
								id="col-amt"
								min="0.01"
								onChange={(e) => setAmountRupees(e.target.value)}
								placeholder={
									collectTarget
										? (collectTarget.balancePaise / 100).toFixed(2)
										: "0.00"
								}
								step="0.01"
								type="number"
								value={amountRupees}
							/>
						</div>
						<div className="space-y-1.5">
							<Label htmlFor="col-mode">Mode</Label>
							<Select
								onValueChange={(value) => {
									if (value) {
										setMode(value as CollectionPaymentMode);
									}
								}}
								value={mode}
							>
								<SelectTrigger className="w-full" id="col-mode">
									<SelectValue placeholder="Mode">
										{MODE_LABELS[mode]}
									</SelectValue>
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="CASH">Cash (Add to my due)</SelectItem>
									<SelectItem value="WORKER_UPI">
										Personal UPI (Add to my due)
									</SelectItem>
									<SelectItem value="WAREHOUSE_UPI">
										Warehouse UPI (Direct)
									</SelectItem>
								</SelectContent>
							</Select>
						</div>
						<div className="space-y-1.5">
							<Label htmlFor="col-note">Note (optional)</Label>
							<Input
								id="col-note"
								onChange={(e) => setNote(e.target.value)}
								placeholder="Reference..."
								value={note}
							/>
						</div>
						<DialogFooter>
							<Button
								onClick={() => setCollectTarget(null)}
								type="button"
								variant="outline"
							>
								Cancel
							</Button>
							<Button disabled={collectMutation.isPending} type="submit">
								{collectMutation.isPending ? "Saving..." : "Record Collection"}
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>

			<CreateSaleDialog
				bucket={saleBucket}
				onClose={() => setSaleBucket(null)}
				onSaleCreated={handleSaleCreated}
			/>
		</div>
	);
}
