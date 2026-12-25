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
	formatPackQuantity,
	formatPaiseToINR,
	rupeesToPaise,
} from "@godamse/utils";
import {
	ArrowRightLeftIcon,
	EyeIcon,
	IndianRupeeIcon,
	PlusIcon,
	Trash2Icon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useFifoPreview, useWarehouseStock } from "@/hooks/use-inventory";
import {
	useCreateTransfer,
	useRecordTransferPayment,
	useTransferDetail,
	useTransferSummary,
	useTransfers,
} from "@/hooks/use-transfers";
import { useWarehouses } from "@/hooks/use-warehouses";
import { ApiClientError } from "@/lib/api";
import type {
	TransferPaymentMode,
	TransferPaymentStatus,
	WarehouseTransferRecord,
} from "@/services/transfer.service";
import type { WarehouseRecord } from "@/services/warehouse.service";

type TransferLine = {
	id: string;
	productId: string;
	qty: string;
};

const PAYMENT_STATUS_LABELS: Record<TransferPaymentStatus, string> = {
	PENDING: "Pending",
	PARTIAL: "Partial",
	PAID: "Paid",
};

const PAYMENT_MODE_LABELS: Record<TransferPaymentMode, string> = {
	CASH: "Cash",
	BANK_TRANSFER: "Bank Transfer",
	UPI: "UPI",
	ADJUSTMENT: "Adjustment",
};

const STATUS_VARIANTS: Record<
	TransferPaymentStatus,
	"default" | "secondary" | "outline"
> = {
	PAID: "default",
	PARTIAL: "outline",
	PENDING: "secondary",
};

const getErrorMessage = (error: unknown): string =>
	error instanceof ApiClientError ? error.message : "Something went wrong";

const makeId = (): string => crypto.randomUUID();

const getMapLabel = (
	map: Map<string, string>,
	key: string
): string | undefined => (key ? map.get(key) : undefined);

const formatDateOnly = (value: string): string =>
	new Date(value).toLocaleDateString("en-IN", {
		day: "2-digit",
		month: "short",
		year: "numeric",
	});

const formatCostRange = (minPaise: number, maxPaise: number): string => {
	if (minPaise === maxPaise) {
		return formatPaiseToINR(minPaise);
	}
	return `${formatPaiseToINR(minPaise)}–${formatPaiseToINR(maxPaise)}`;
};

type TransferLineFifoCostProps = {
	productId: string;
	qty: number;
	warehouseId: string;
};

function TransferLineFifoCost({
	productId,
	qty,
	warehouseId,
}: TransferLineFifoCostProps) {
	const { data, isFetching } = useFifoPreview({
		warehouseId,
		productId,
		qty,
	});
	const preview = data?.data;

	if (isFetching) {
		return (
			<p className="text-muted-foreground text-xs">Calculating FIFO cost...</p>
		);
	}

	if (!preview) {
		return null;
	}

	if (preview.shortQty > 0) {
		return (
			<p className="text-destructive text-xs">
				Insufficient stock (short by {preview.shortQty})
			</p>
		);
	}

	const breakdown = preview.allocations
		.map((slice) => `${slice.qty} × ${formatPaiseToINR(slice.unitCostPaise)}`)
		.join(" + ");

	return (
		<p className="text-xs font-medium">
			FIFO Cost: {formatPaiseToINR(preview.estimatedCostPaise)}{" "}
			<span className="text-muted-foreground font-normal">({breakdown})</span>
		</p>
	);
}

const validateLines = (
	lines: TransferLine[]
): Array<{ productId: string; qty: number }> | null => {
	const parsed: Array<{ productId: string; qty: number }> = [];
	for (const line of lines) {
		const qty = Number(line.qty);
		if (!(line.productId && Number.isInteger(qty) && qty > 0)) {
			return null;
		}
		parsed.push({ productId: line.productId, qty });
	}
	return parsed.length > 0 ? parsed : null;
};

type CreateTransferDialogProps = {
	onOpenChange: (open: boolean) => void;
	open: boolean;
	warehouses: WarehouseRecord[];
};

function CreateTransferDialog({
	onOpenChange,
	open,
	warehouses,
}: CreateTransferDialogProps) {
	const [clientRequestId, setClientRequestId] = useState(makeId);
	const [fromWarehouseId, setFromWarehouseId] = useState(
		warehouses[0]?._id ?? ""
	);
	const [toWarehouseId, setToWarehouseId] = useState(warehouses[1]?._id ?? "");
	const [lines, setLines] = useState<TransferLine[]>([
		{ id: makeId(), productId: "", qty: "" },
	]);
	const [initialPaidRupees, setInitialPaidRupees] = useState("");
	const [paymentMode, setPaymentMode] = useState<TransferPaymentMode>("CASH");
	const [note, setNote] = useState("");

	const { data: sourceStockData } = useWarehouseStock(
		fromWarehouseId,
		{ includeOutOfStock: false },
		open && Boolean(fromWarehouseId)
	);
	const stockItems = sourceStockData?.data.items ?? [];
	const stockMap = new Map(stockItems.map((item) => [item.productId, item]));
	const warehouseMap = new Map(
		warehouses.map((wh) => [wh._id, `${wh.name} (${wh.code})`])
	);
	const createMutation = useCreateTransfer();

	const handleFromChange = (value: string | null) => {
		if (!value) {
			return;
		}
		setFromWarehouseId(value);
		if (value === toWarehouseId) {
			setToWarehouseId(warehouses.find((wh) => wh._id !== value)?._id ?? "");
		}
		setLines([{ id: makeId(), productId: "", qty: "" }]);
	};

	const updateLine = (id: string, patch: Partial<TransferLine>) => {
		setLines((prev) =>
			prev.map((line) => (line.id === id ? { ...line, ...patch } : line))
		);
	};

	const resetAndClose = () => {
		setClientRequestId(makeId());
		setInitialPaidRupees("");
		setNote("");
		setLines([{ id: makeId(), productId: "", qty: "" }]);
		onOpenChange(false);
	};

	const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		if (!(fromWarehouseId && toWarehouseId)) {
			toast.error("Select source and destination warehouses");
			return;
		}

		const items = validateLines(lines);
		if (!items) {
			toast.error("Select a product and enter whole quantity > 0");
			return;
		}

		const paidRupees = Number(initialPaidRupees || "0");
		if (!(Number.isFinite(paidRupees) && paidRupees >= 0)) {
			toast.error("Enter a valid initial paid amount");
			return;
		}

		try {
			await createMutation.mutateAsync({
				fromWarehouseId,
				toWarehouseId,
				items,
				initialPaidAmountPaise: rupeesToPaise(paidRupees),
				paymentMode: paidRupees > 0 ? paymentMode : undefined,
				note: note.trim() || undefined,
				clientRequestId,
			});
			toast.success("Stock transferred (FIFO cost preserved)");
			resetAndClose();
		} catch (error) {
			toast.error(getErrorMessage(error));
		}
	};

	return (
		<Dialog onOpenChange={onOpenChange} open={open}>
			<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle>Inter-Warehouse Stock Transfer</DialogTitle>
					<DialogDescription>
						Deducts source warehouse in strict FIFO order and preserves original
						unitCostPaise &amp; purchasedAt. Zero P&amp;L / GST impact.
					</DialogDescription>
				</DialogHeader>
				<form className="space-y-4" onSubmit={handleSubmit}>
					<div className="grid gap-4 sm:grid-cols-2">
						<div className="space-y-2">
							<Label htmlFor="tr-src">From Warehouse</Label>
							<Select onValueChange={handleFromChange} value={fromWarehouseId}>
								<SelectTrigger className="w-full" id="tr-src">
									<SelectValue placeholder="Source warehouse">
										{getMapLabel(warehouseMap, fromWarehouseId)}
									</SelectValue>
								</SelectTrigger>
								<SelectContent>
									{warehouses.map((wh) => (
										<SelectItem key={wh._id} value={wh._id}>
											{wh.name} ({wh.code})
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
						<div className="space-y-2">
							<Label htmlFor="tr-dst">To Warehouse</Label>
							<Select
								onValueChange={(value) => {
									if (value) {
										setToWarehouseId(value);
									}
								}}
								value={toWarehouseId}
							>
								<SelectTrigger className="w-full" id="tr-dst">
									<SelectValue placeholder="Destination warehouse">
										{getMapLabel(warehouseMap, toWarehouseId)}
									</SelectValue>
								</SelectTrigger>
								<SelectContent>
									{warehouses
										.filter((wh) => wh._id !== fromWarehouseId)
										.map((wh) => (
											<SelectItem key={wh._id} value={wh._id}>
												{wh.name} ({wh.code})
											</SelectItem>
										))}
								</SelectContent>
							</Select>
						</div>
					</div>

					<div className="space-y-2">
						<div className="flex items-center justify-between">
							<p className="text-sm font-medium">Products to Move</p>
							<Button
								onClick={() =>
									setLines((prev) => [
										...prev,
										{ id: makeId(), productId: "", qty: "" },
									])
								}
								size="sm"
								type="button"
								variant="outline"
							>
								<PlusIcon className="mr-1 size-3.5" />
								Add Product
							</Button>
						</div>
						{stockItems.length === 0 ? (
							<p className="text-muted-foreground rounded-md border p-3 text-xs">
								No available FIFO stock in the selected source warehouse.
							</p>
						) : null}
						<div className="space-y-2">
							{lines.map((line) => {
								const stockEntry = line.productId
									? stockMap.get(line.productId)
									: undefined;
								const costText = stockEntry
									? formatCostRange(
											stockEntry.minUnitCostPaise,
											stockEntry.maxUnitCostPaise
										)
									: "";
								const selectedLabel = stockEntry
									? `${stockEntry.product.name} (${stockEntry.product.sku}) — ${stockEntry.qtyRemaining} ${stockEntry.product.packUnit}`
									: undefined;
								const parsedQty = Number(line.qty);
								const hasValidQty =
									Number.isInteger(parsedQty) && parsedQty > 0;

								return (
									<div
										className="space-y-1 rounded-lg border p-3"
										key={line.id}
									>
										<div className="grid gap-2 sm:grid-cols-[1fr_110px_auto]">
											<Select
												onValueChange={(value) => {
													if (value) {
														updateLine(line.id, { productId: value });
													}
												}}
												value={line.productId}
											>
												<SelectTrigger className="w-full">
													<SelectValue placeholder="Select product">
														{selectedLabel}
													</SelectValue>
												</SelectTrigger>
												<SelectContent>
													{stockItems.map((item) => (
														<SelectItem
															key={item.productId}
															value={item.productId}
														>
															{item.product.name} ({item.product.sku}) —{" "}
															{item.qtyRemaining} {item.product.packUnit} ·{" "}
															{formatCostRange(
																item.minUnitCostPaise,
																item.maxUnitCostPaise
															)}
														</SelectItem>
													))}
												</SelectContent>
											</Select>
											<Input
												max={stockEntry?.qtyRemaining}
												min={1}
												onChange={(e) =>
													updateLine(line.id, { qty: e.target.value })
												}
												placeholder="Qty"
												required
												step={1}
												type="number"
												value={line.qty}
											/>
											<Button
												disabled={lines.length <= 1}
												onClick={() =>
													setLines((prev) =>
														prev.length > 1
															? prev.filter((item) => item.id !== line.id)
															: prev
													)
												}
												size="icon-sm"
												type="button"
												variant="ghost"
											>
												<Trash2Icon className="text-destructive size-4" />
											</Button>
										</div>
										{stockEntry ? (
											<p className="text-muted-foreground text-xs">
												Available:{" "}
												{formatPackQuantity(
													stockEntry.qtyRemaining,
													stockEntry.product.packUnit,
													stockEntry.product.subUnit,
													stockEntry.product.unitsPerPack
												)}{" "}
												· Purchase Rate: {costText}/
												{stockEntry.product.packUnit}
											</p>
										) : null}
										{stockEntry && hasValidQty ? (
											<TransferLineFifoCost
												productId={line.productId}
												qty={parsedQty}
												warehouseId={fromWarehouseId}
											/>
										) : null}
									</div>
								);
							})}
						</div>
					</div>

					<div className="grid gap-4 sm:grid-cols-2">
						<div className="space-y-2">
							<Label htmlFor="tr-paid">Internal Paid Now ₹ (optional)</Label>
							<Input
								id="tr-paid"
								min={0}
								onChange={(e) => setInitialPaidRupees(e.target.value)}
								placeholder="0.00"
								step="0.01"
								type="number"
								value={initialPaidRupees}
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="tr-mode">Payment Mode</Label>
							<Select
								onValueChange={(value) => {
									if (value) {
										setPaymentMode(value as TransferPaymentMode);
									}
								}}
								value={paymentMode}
							>
								<SelectTrigger className="w-full" id="tr-mode">
									<SelectValue placeholder="Mode">
										{PAYMENT_MODE_LABELS[paymentMode]}
									</SelectValue>
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="CASH">Cash</SelectItem>
									<SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
									<SelectItem value="UPI">UPI</SelectItem>
									<SelectItem value="ADJUSTMENT">Adjustment</SelectItem>
								</SelectContent>
							</Select>
						</div>
					</div>

					<div className="space-y-2">
						<Label htmlFor="tr-note">Note (optional)</Label>
						<Input
							id="tr-note"
							onChange={(e) => setNote(e.target.value)}
							placeholder="Internal movement note..."
							value={note}
						/>
					</div>

					<DialogFooter>
						<Button onClick={resetAndClose} type="button" variant="outline">
							Cancel
						</Button>
						<Button disabled={createMutation.isPending} type="submit">
							{createMutation.isPending ? "Transferring..." : "Transfer Stock"}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

type RecordPaymentDialogProps = {
	onClose: () => void;
	transfer: WarehouseTransferRecord | null;
};

function RecordPaymentDialog({ onClose, transfer }: RecordPaymentDialogProps) {
	const remainingPaise = transfer
		? transfer.transferAmountPaise - transfer.paidAmountPaise
		: 0;
	const [amountRupees, setAmountRupees] = useState("");
	const [mode, setMode] = useState<TransferPaymentMode>("CASH");
	const [note, setNote] = useState("");
	const paymentMutation = useRecordTransferPayment();

	const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		if (!transfer) {
			return;
		}
		const rupees = amountRupees ? Number(amountRupees) : remainingPaise / 100;
		const amountPaise = rupeesToPaise(rupees);
		if (!(Number.isFinite(amountPaise) && amountPaise > 0)) {
			toast.error("Enter a valid payment amount");
			return;
		}

		try {
			await paymentMutation.mutateAsync({
				id: transfer._id,
				payload: {
					amountPaise,
					mode,
					note: note.trim() || undefined,
					clientRequestId: makeId(),
				},
			});
			toast.success("Internal transfer payment recorded");
			setAmountRupees("");
			setNote("");
			onClose();
		} catch (error) {
			toast.error(getErrorMessage(error));
		}
	};

	return (
		<Dialog
			onOpenChange={(open) => {
				if (!open) {
					onClose();
				}
			}}
			open={Boolean(transfer)}
		>
			<DialogContent>
				<DialogHeader>
					<DialogTitle>Record Internal Transfer Payment</DialogTitle>
					<DialogDescription>
						Remaining balance: {formatPaiseToINR(remainingPaise)}
					</DialogDescription>
				</DialogHeader>
				<form className="space-y-4" onSubmit={handleSubmit}>
					<div className="space-y-2">
						<Label htmlFor="tp-amt">Amount (₹)</Label>
						<Input
							id="tp-amt"
							min="0.01"
							onChange={(e) => setAmountRupees(e.target.value)}
							placeholder={(remainingPaise / 100).toFixed(2)}
							step="0.01"
							type="number"
							value={amountRupees}
						/>
					</div>
					<div className="space-y-2">
						<Label htmlFor="tp-mode">Mode</Label>
						<Select
							onValueChange={(value) => {
								if (value) {
									setMode(value as TransferPaymentMode);
								}
							}}
							value={mode}
						>
							<SelectTrigger className="w-full" id="tp-mode">
								<SelectValue placeholder="Mode">
									{PAYMENT_MODE_LABELS[mode]}
								</SelectValue>
							</SelectTrigger>
							<SelectContent>
								<SelectItem value="CASH">Cash</SelectItem>
								<SelectItem value="BANK_TRANSFER">Bank Transfer</SelectItem>
								<SelectItem value="UPI">UPI</SelectItem>
								<SelectItem value="ADJUSTMENT">Adjustment</SelectItem>
							</SelectContent>
						</Select>
					</div>
					<div className="space-y-2">
						<Label htmlFor="tp-note">UTR / Note (optional)</Label>
						<Input
							id="tp-note"
							onChange={(e) => setNote(e.target.value)}
							placeholder="Reference or remarks..."
							value={note}
						/>
					</div>
					<DialogFooter>
						<Button onClick={onClose} type="button" variant="outline">
							Cancel
						</Button>
						<Button disabled={paymentMutation.isPending} type="submit">
							{paymentMutation.isPending ? "Saving..." : "Save Payment"}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}

type TransferDetailSheetProps = {
	onClose: () => void;
	transferId: string;
};

function TransferDetailSheet({
	onClose,
	transferId,
}: TransferDetailSheetProps) {
	const { data, isPending } = useTransferDetail(
		transferId,
		Boolean(transferId)
	);
	const detail = data?.data;

	return (
		<Sheet
			onOpenChange={(open) => {
				if (!open) {
					onClose();
				}
			}}
			open={Boolean(transferId)}
		>
			<SheetContent className="overflow-y-auto sm:max-w-xl">
				<SheetHeader>
					<SheetTitle>Transfer Details</SheetTitle>
					<SheetDescription>
						{detail
							? `${detail.fromWarehouse?.name ?? detail.fromWarehouseId} → ${detail.toWarehouse?.name ?? detail.toWarehouseId}`
							: "FIFO batch lineage & internal payments"}
					</SheetDescription>
				</SheetHeader>
				<div className="space-y-4 p-4">
					{isPending || !detail ? (
						<Skeleton className="h-40 w-full" />
					) : (
						<>
							<Card>
								<CardContent className="grid grid-cols-2 gap-3 pt-4 text-sm">
									<div>
										<p className="text-muted-foreground text-xs">Date</p>
										<p className="font-medium">{detail.transferDate}</p>
									</div>
									<div>
										<p className="text-muted-foreground text-xs">Status</p>
										<Badge variant={STATUS_VARIANTS[detail.paymentStatus]}>
											{PAYMENT_STATUS_LABELS[detail.paymentStatus]}
										</Badge>
									</div>
									<div>
										<p className="text-muted-foreground text-xs">
											FIFO Cost Total
										</p>
										<p className="font-semibold">
											{formatPaiseToINR(detail.transferAmountPaise)}
										</p>
									</div>
									<div>
										<p className="text-muted-foreground text-xs">Paid</p>
										<p className="font-semibold">
											{formatPaiseToINR(detail.paidAmountPaise)}
										</p>
									</div>
								</CardContent>
							</Card>

							<Card>
								<CardHeader className="pb-2">
									<CardTitle className="text-sm">
										Items &amp; Preserved FIFO Batches
									</CardTitle>
								</CardHeader>
								<CardContent className="space-y-3 text-sm">
									{detail.items.map((item) => (
										<div
											className="space-y-2 border-b pb-3 last:border-0 last:pb-0"
											key={item.productId}
										>
											<div className="flex items-center justify-between">
												<span className="font-medium">
													{item.productName} ({item.sku})
												</span>
												<span className="font-semibold">
													{formatPaiseToINR(item.totalCostPaise)}
												</span>
											</div>
											<p className="text-muted-foreground text-xs">
												Moved:{" "}
												{formatPackQuantity(
													item.qty,
													item.packUnit,
													item.subUnit,
													item.unitsPerPack
												)}
											</p>
											<div className="space-y-1 pl-2">
												{item.batchAllocations.map((slice) => (
													<div
														className="text-muted-foreground flex justify-between text-xs"
														key={slice.targetBatchId}
													>
														<span>
															{slice.qty} @{" "}
															{formatPaiseToINR(slice.unitCostPaise)} (orig.{" "}
															{formatDateOnly(slice.purchasedAt)})
														</span>
														<span>{slice.sourceBatchId.slice(0, 6)}→new</span>
													</div>
												))}
											</div>
										</div>
									))}
								</CardContent>
							</Card>

							<Card>
								<CardHeader className="pb-2">
									<CardTitle className="text-sm">
										Internal Payment History
									</CardTitle>
								</CardHeader>
								<CardContent className="space-y-2 text-sm">
									{detail.paymentHistory.length > 0 ? (
										detail.paymentHistory.map((entry) => (
											<div
												className="flex items-center justify-between border-b pb-2 last:border-0 last:pb-0"
												key={entry._id}
											>
												<div>
													<p className="font-medium">
														{PAYMENT_MODE_LABELS[entry.mode]}
													</p>
													<p className="text-muted-foreground text-xs">
														{formatDateOnly(entry.paidAt)}
														{entry.note ? ` • ${entry.note}` : ""}
													</p>
												</div>
												<span className="font-semibold">
													{formatPaiseToINR(entry.amountPaise)}
												</span>
											</div>
										))
									) : (
										<p className="text-muted-foreground text-xs">
											No internal payments recorded yet.
										</p>
									)}
								</CardContent>
							</Card>
						</>
					)}
				</div>
			</SheetContent>
		</Sheet>
	);
}

export default function TransfersView() {
	const [statusFilter, setStatusFilter] = useState("__all__");
	const [isCreateOpen, setIsCreateOpen] = useState(false);
	const [selectedTransferId, setSelectedTransferId] = useState("");
	const [paymentTarget, setPaymentTarget] =
		useState<WarehouseTransferRecord | null>(null);

	const { data: warehousesData } = useWarehouses({ limit: 50 });
	const warehouses = warehousesData?.data ?? [];

	const { data: summaryData } = useTransferSummary();
	const { data: transfersData, isPending } = useTransfers({
		paymentStatus:
			statusFilter === "__all__"
				? undefined
				: (statusFilter as TransferPaymentStatus),
		limit: 50,
	});

	const summary = summaryData?.data;
	const transfers = transfersData?.data ?? [];
	const statusFilterLabel =
		statusFilter === "__all__"
			? "All Statuses"
			: PAYMENT_STATUS_LABELS[statusFilter as TransferPaymentStatus];

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<div className="flex items-center gap-2">
						<h1 className="text-2xl font-bold">Stock Transfers</h1>
						<Badge variant="outline">Zero P&amp;L Impact</Badge>
					</div>
					<p className="text-muted-foreground text-sm">
						Move FIFO stock between warehouses preserving original cost and
						purchase date. Excluded from sales, GST, and profit.
					</p>
				</div>
				<Button
					disabled={warehouses.length < 2}
					onClick={() => setIsCreateOpen(true)}
					type="button"
				>
					<ArrowRightLeftIcon className="mr-1.5 size-4" />
					New Transfer
				</Button>
			</div>

			<div className="grid gap-4 sm:grid-cols-3">
				<Card>
					<CardHeader className="pb-2">
						<CardDescription>Total Transfers</CardDescription>
						<CardTitle className="text-2xl">
							{transfersData?.pagination.total ?? 0}
						</CardTitle>
					</CardHeader>
				</Card>
				<Card>
					<CardHeader className="pb-2">
						<CardDescription>Pending Internal Dues</CardDescription>
						<CardTitle className="text-2xl">
							{formatPaiseToINR(summary?.pendingAmountPaise ?? 0)}
						</CardTitle>
						<CardDescription>
							{summary?.pendingCount ?? 0} open transfer(s)
						</CardDescription>
					</CardHeader>
				</Card>
				<Card>
					<CardHeader className="pb-2">
						<CardDescription>Total Moved (FIFO Cost)</CardDescription>
						<CardTitle className="text-2xl">
							{formatPaiseToINR(summary?.totalTransferAmountPaise ?? 0)}
						</CardTitle>
					</CardHeader>
				</Card>
			</div>

			<Card>
				<CardHeader>
					<div className="flex flex-wrap items-center justify-between gap-3">
						<div>
							<CardTitle className="text-base">Transfer History</CardTitle>
							<CardDescription>
								Internal settlement tracking between warehouses.
							</CardDescription>
						</div>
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
								<SelectItem value="PENDING">Pending</SelectItem>
								<SelectItem value="PARTIAL">Partial</SelectItem>
								<SelectItem value="PAID">Paid</SelectItem>
							</SelectContent>
						</Select>
					</div>
				</CardHeader>
				<CardContent>
					{isPending ? (
						<Skeleton className="h-40 w-full" />
					) : (
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Date</TableHead>
									<TableHead>Route</TableHead>
									<TableHead className="text-right">Items</TableHead>
									<TableHead className="text-right">FIFO Cost</TableHead>
									<TableHead className="text-right">Paid</TableHead>
									<TableHead>Status</TableHead>
									<TableHead className="text-right">Actions</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{transfers.length > 0 ? (
									transfers.map((tr) => (
										<TableRow key={tr._id}>
											<TableCell>{tr.transferDate}</TableCell>
											<TableCell className="font-medium">
												{tr.fromWarehouse?.code ?? tr.fromWarehouseId} →{" "}
												{tr.toWarehouse?.code ?? tr.toWarehouseId}
											</TableCell>
											<TableCell className="text-right">
												{tr.items.length}
											</TableCell>
											<TableCell className="text-right font-medium">
												{formatPaiseToINR(tr.transferAmountPaise)}
											</TableCell>
											<TableCell className="text-right">
												{formatPaiseToINR(tr.paidAmountPaise)}
											</TableCell>
											<TableCell>
												<Badge variant={STATUS_VARIANTS[tr.paymentStatus]}>
													{PAYMENT_STATUS_LABELS[tr.paymentStatus]}
												</Badge>
											</TableCell>
											<TableCell className="space-x-1 text-right">
												{tr.paymentStatus === "PAID" ? null : (
													<Button
														onClick={() => setPaymentTarget(tr)}
														size="icon-sm"
														title="Record payment"
														type="button"
														variant="ghost"
													>
														<IndianRupeeIcon className="size-4" />
													</Button>
												)}
												<Button
													onClick={() => setSelectedTransferId(tr._id)}
													size="icon-sm"
													title="View details"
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
											No inter-warehouse transfers yet.
										</TableCell>
									</TableRow>
								)}
							</TableBody>
						</Table>
					)}
				</CardContent>
			</Card>

			<CreateTransferDialog
				onOpenChange={setIsCreateOpen}
				open={isCreateOpen}
				warehouses={warehouses}
			/>
			<RecordPaymentDialog
				onClose={() => setPaymentTarget(null)}
				transfer={paymentTarget}
			/>
			<TransferDetailSheet
				onClose={() => setSelectedTransferId("")}
				transferId={selectedTransferId}
			/>
		</div>
	);
}
