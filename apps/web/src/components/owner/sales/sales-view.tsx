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
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@godamse/ui/components/select";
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
import { formatPackQuantity, formatPaiseToINR } from "@godamse/utils";
import {
	CopyIcon,
	ExternalLinkIcon,
	EyeIcon,
	MessageCircleIcon,
	PackagePlusIcon,
	ReceiptIcon,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { CloseBucketDialog } from "@/components/owner/sales/close-bucket-dialog";
import { CreateSaleDialog } from "@/components/owner/sales/create-sale-dialog";
import { DispatchBucketDialog } from "@/components/owner/sales/dispatch-bucket-dialog";
import { useWarehouseStaff } from "@/hooks/use-employees";
import { useBuckets, useSales } from "@/hooks/use-sales";
import { useWarehouses } from "@/hooks/use-warehouses";
import type {
	EmployeeBucketRecord,
	SalePaymentMode,
	SaleRecord,
} from "@/services/sales.service";

const PAYMENT_LABELS: Record<SalePaymentMode, string> = {
	CASH: "Cash",
	WORKER_UPI: "Worker UPI",
	WAREHOUSE_UPI: "Warehouse UPI",
	CREDIT: "Credit",
};

type SaleShareSheetProps = {
	onClose: () => void;
	sale: SaleRecord | null;
};

function SaleShareSheet({ onClose, sale }: SaleShareSheetProps) {
	const handleCopyLink = async () => {
		if (!sale) {
			return;
		}
		await navigator.clipboard.writeText(sale.share.invoiceUrl);
		toast.success("Invoice link copied");
	};

	return (
		<Sheet
			onOpenChange={(open) => {
				if (!open) {
					onClose();
				}
			}}
			open={Boolean(sale)}
		>
			<SheetContent className="overflow-y-auto sm:max-w-lg">
				<SheetHeader>
					<SheetTitle>{sale?.billNo ?? "Invoice"}</SheetTitle>
					<SheetDescription>
						{sale?.customerShopName ?? "Walk-in Customer"} · {sale?.saleDate}
					</SheetDescription>
				</SheetHeader>
				{sale ? (
					<div className="space-y-4 p-4">
						<div className="flex flex-wrap gap-2">
							<a
								href={sale.share.whatsappUrl}
								rel="noopener noreferrer"
								target="_blank"
							>
								<Button size="sm" type="button">
									<MessageCircleIcon className="mr-1.5 size-4" />
									Share on WhatsApp
								</Button>
							</a>
							<Link href={`/i/${sale.billToken}`} target="_blank">
								<Button size="sm" type="button" variant="outline">
									<ExternalLinkIcon className="mr-1.5 size-4" />
									Printable Invoice
								</Button>
							</Link>
							<Button
								onClick={handleCopyLink}
								size="sm"
								type="button"
								variant="ghost"
							>
								<CopyIcon className="mr-1.5 size-4" />
								Copy Link
							</Button>
						</div>

						<Card>
							<CardContent className="grid grid-cols-2 gap-3 pt-4 text-sm">
								<div>
									<p className="text-muted-foreground text-xs">Warehouse</p>
									<p className="font-medium">{sale.warehouseName}</p>
								</div>
								<div>
									<p className="text-muted-foreground text-xs">Worker</p>
									<p className="font-medium">{sale.employeeName}</p>
								</div>
								<div>
									<p className="text-muted-foreground text-xs">Taxable</p>
									<p className="font-medium">
										{formatPaiseToINR(sale.taxableAmountPaise)}
									</p>
								</div>
								<div>
									<p className="text-muted-foreground text-xs">GST (C+S)</p>
									<p className="font-medium">
										{formatPaiseToINR(sale.cgstPaise + sale.sgstPaise)}
									</p>
								</div>
								<div>
									<p className="text-muted-foreground text-xs">Bill Total</p>
									<p className="font-bold">
										{formatPaiseToINR(sale.totalAmountPaise)}
									</p>
								</div>
								{sale.grossProfitPaise === undefined ? null : (
									<div>
										<p className="text-muted-foreground text-xs">
											Gross Profit
										</p>
										<p className="font-semibold">
											{formatPaiseToINR(sale.grossProfitPaise)}
										</p>
									</div>
								)}
							</CardContent>
						</Card>

						<Card>
							<CardHeader className="pb-2">
								<CardTitle className="text-sm">Items</CardTitle>
							</CardHeader>
							<CardContent className="space-y-2 text-sm">
								{sale.items.map((item) => (
									<div
										className="flex items-center justify-between border-b pb-2 last:border-0 last:pb-0"
										key={item.productId}
									>
										<div>
											<p className="font-medium">{item.productName}</p>
											<p className="text-muted-foreground text-xs">
												{item.qty} {item.packUnit} ×{" "}
												{formatPaiseToINR(item.sellingPricePaise)} (GST{" "}
												{item.cgstPercent + item.sgstPercent}%)
											</p>
										</div>
										<span className="font-medium">
											{formatPaiseToINR(item.lineTotalPaise)}
										</span>
									</div>
								))}
							</CardContent>
						</Card>

						<Card>
							<CardHeader className="pb-2">
								<CardTitle className="text-sm">Payments</CardTitle>
							</CardHeader>
							<CardContent className="space-y-1.5 text-sm">
								{sale.payments.map((payment) => (
									<div
										className="flex justify-between"
										key={`${payment.mode}-${payment.amountPaise}-${payment.note ?? ""}`}
									>
										<span>{PAYMENT_LABELS[payment.mode]}</span>
										<span className="font-medium">
											{formatPaiseToINR(payment.amountPaise)}
										</span>
									</div>
								))}
							</CardContent>
						</Card>
					</div>
				) : null}
			</SheetContent>
		</Sheet>
	);
}

const getFilterLabel = (
	map: Map<string, string>,
	value: string,
	fallback: string
): string => (value === "__all__" ? fallback : (map.get(value) ?? fallback));

type SalesViewProps = {
	lockedWarehouseId?: string;
};

export default function SalesView({ lockedWarehouseId }: SalesViewProps = {}) {
	const [filterWarehouseId, setFilterWarehouseId] = useState(
		lockedWarehouseId ?? "__all__"
	);
	const [filterEmployeeId, setFilterEmployeeId] = useState("__all__");
	const [isDispatchOpen, setIsDispatchOpen] = useState(false);
	const [activeSaleBucket, setActiveSaleBucket] =
		useState<EmployeeBucketRecord | null>(null);
	const [activeCloseBucket, setActiveCloseBucket] =
		useState<EmployeeBucketRecord | null>(null);
	const [selectedSale, setSelectedSale] = useState<SaleRecord | null>(null);

	const { data: warehousesData } = useWarehouses({ limit: 50 });
	const warehouses = warehousesData?.data ?? [];
	const warehouseMap = new Map(
		warehouses.map((wh) => [wh._id, `${wh.name} (${wh.code})`])
	);

	const resolvedWarehouseId =
		lockedWarehouseId ??
		(filterWarehouseId === "__all__" ? undefined : filterWarehouseId);
	const { data: staffFilterData } = useWarehouseStaff(
		resolvedWarehouseId ?? "",
		"all",
		Boolean(resolvedWarehouseId)
	);
	const staffFilterOptions = staffFilterData?.data ?? [];
	const staffFilterMap = new Map(
		staffFilterOptions.map((st) => [st.employeeId, st.filterLabel])
	);

	const { data: bucketsData, isPending: isBucketsPending } = useBuckets({
		warehouseId: resolvedWarehouseId,
		status: "OPEN",
		limit: 50,
	});
	const { data: salesData, isPending: isSalesPending } = useSales({
		warehouseId: resolvedWarehouseId,
		employeeId: filterEmployeeId === "__all__" ? undefined : filterEmployeeId,
		limit: 50,
	});

	const openBuckets = bucketsData?.data ?? [];
	const sales = salesData?.data ?? [];

	const warehouseFilterLabel = getFilterLabel(
		warehouseMap,
		filterWarehouseId,
		"All Warehouses"
	);
	const employeeFilterLabel = getFilterLabel(
		staffFilterMap,
		filterEmployeeId,
		"All Employees"
	);

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h1 className="text-2xl font-bold">Dispatch &amp; Sales</h1>
					<p className="text-muted-foreground text-sm">
						Morning bucket dispatch, final GST-inclusive billing, split
						payments, and WhatsApp invoice share.
					</p>
				</div>
				<Button onClick={() => setIsDispatchOpen(true)} type="button">
					<PackagePlusIcon className="mr-1.5 size-4" />
					Dispatch Bucket
				</Button>
			</div>

			<div className="flex flex-wrap items-center gap-3">
				{lockedWarehouseId ? null : (
					<Select
						onValueChange={(value) => {
							setFilterWarehouseId(value ?? "__all__");
							setFilterEmployeeId("__all__");
						}}
						value={filterWarehouseId}
					>
						<SelectTrigger className="w-56">
							<SelectValue placeholder="All Warehouses">
								{warehouseFilterLabel}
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
				)}
				{resolvedWarehouseId ? (
					<Select
						onValueChange={(value) => setFilterEmployeeId(value ?? "__all__")}
						value={filterEmployeeId}
					>
						<SelectTrigger className="w-56">
							<SelectValue placeholder="All Employees">
								{employeeFilterLabel}
							</SelectValue>
						</SelectTrigger>
						<SelectContent>
							<SelectItem value="__all__">All Employees</SelectItem>
							{staffFilterOptions.map((st) => (
								<SelectItem key={st._id} value={st.employeeId}>
									{st.filterLabel}
								</SelectItem>
							))}
						</SelectContent>
					</Select>
				) : null}
			</div>

			<Tabs defaultValue="buckets">
				<TabsList>
					<TabsTrigger value="buckets">
						Open Buckets ({openBuckets.length})
					</TabsTrigger>
					<TabsTrigger value="sales">
						Sales &amp; Bills ({sales.length})
					</TabsTrigger>
				</TabsList>

				<TabsContent className="pt-2" value="buckets">
					{isBucketsPending ? (
						<Skeleton className="h-40 w-full" />
					) : (
						<div className="grid gap-4 md:grid-cols-2">
							{openBuckets.length > 0 ? (
								openBuckets.map((bucket) => (
									<Card key={bucket._id}>
										<CardHeader>
											<div className="flex items-start justify-between gap-2">
												<div>
													<CardTitle className="text-base">
														{bucket.employeeName}
													</CardTitle>
													<CardDescription>
														{bucket.warehouse?.name ?? bucket.warehouseId} ·{" "}
														{bucket.bucketDate}
													</CardDescription>
												</div>
												<Badge>OPEN</Badge>
											</div>
										</CardHeader>
										<CardContent className="space-y-3">
											<div className="space-y-1.5 text-sm">
												{bucket.productSummary.map((item) => (
													<div
														className="flex items-center justify-between"
														key={item.productId}
													>
														<span>{item.productName}</span>
														<span className="font-medium">
															{formatPackQuantity(
																item.qtyRemaining,
																item.packUnit,
																item.subUnit,
																item.unitsPerPack
															)}{" "}
															<span className="text-muted-foreground text-xs">
																/ {item.qtyDispatched}
															</span>
														</span>
													</div>
												))}
											</div>
											<div className="grid grid-cols-2 gap-2">
												<Button
													onClick={() => setActiveSaleBucket(bucket)}
													size="sm"
													type="button"
												>
													<ReceiptIcon className="mr-1.5 size-4" />
													New Sale
												</Button>
												<Button
													onClick={() => setActiveCloseBucket(bucket)}
													size="sm"
													type="button"
													variant="outline"
												>
													Close Shift
												</Button>
											</div>
										</CardContent>
									</Card>
								))
							) : (
								<Card className="md:col-span-2">
									<CardContent className="text-muted-foreground py-8 text-center text-sm">
										No open buckets right now. Dispatch stock to a worker to
										start billing.
									</CardContent>
								</Card>
							)}
						</div>
					)}
				</TabsContent>

				<TabsContent className="pt-2" value="sales">
					<Card>
						<CardHeader>
							<CardTitle className="text-base">Final Sales Bills</CardTitle>
							<CardDescription>
								Immutable GST-inclusive bills with WhatsApp share links.
							</CardDescription>
						</CardHeader>
						<CardContent>
							{isSalesPending ? (
								<Skeleton className="h-40 w-full" />
							) : (
								<Table>
									<TableHeader>
										<TableRow>
											<TableHead>Bill No.</TableHead>
											<TableHead>Date</TableHead>
											<TableHead>Shop</TableHead>
											<TableHead>Worker</TableHead>
											<TableHead className="text-right">Total</TableHead>
											<TableHead className="text-right">Udhar</TableHead>
											<TableHead className="text-right">Actions</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{sales.length > 0 ? (
											sales.map((sale) => (
												<TableRow key={sale._id}>
													<TableCell className="font-medium">
														{sale.billNo}
													</TableCell>
													<TableCell>{sale.saleDate}</TableCell>
													<TableCell>
														{sale.customerShopName ?? "Walk-in"}
													</TableCell>
													<TableCell>{sale.employeeName}</TableCell>
													<TableCell className="text-right font-medium">
														{formatPaiseToINR(sale.totalAmountPaise)}
													</TableCell>
													<TableCell className="text-right">
														{sale.creditPaise > 0
															? formatPaiseToINR(sale.creditPaise)
															: "—"}
													</TableCell>
													<TableCell className="space-x-1 text-right">
														<a
															href={sale.share.whatsappUrl}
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
														<Button
															onClick={() => setSelectedSale(sale)}
															size="icon-sm"
															title="View bill"
															type="button"
															variant="ghost"
														>
															<EyeIcon className="size-4" />
														</Button>
													</TableCell>
												</TableRow>
											))
										) : (
											<TableRow>
												<TableCell
													className="text-muted-foreground py-8 text-center"
													colSpan={7}
												>
													No sales recorded yet.
												</TableCell>
											</TableRow>
										)}
									</TableBody>
								</Table>
							)}
						</CardContent>
					</Card>
				</TabsContent>
			</Tabs>

			<DispatchBucketDialog
				lockedWarehouseId={lockedWarehouseId}
				onOpenChange={setIsDispatchOpen}
				open={isDispatchOpen}
				warehouses={warehouses}
			/>
			<CreateSaleDialog
				bucket={activeSaleBucket}
				onClose={() => setActiveSaleBucket(null)}
				onSaleCreated={(sale) => setSelectedSale(sale)}
			/>
			<CloseBucketDialog
				bucket={activeCloseBucket}
				onClose={() => setActiveCloseBucket(null)}
			/>
			<SaleShareSheet
				onClose={() => setSelectedSale(null)}
				sale={selectedSale}
			/>
		</div>
	);
}
