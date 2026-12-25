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
import { Switch } from "@godamse/ui/components/switch";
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
import {
	formatPackQuantity,
	formatPaiseToINR,
	getTodayDateKey,
	rupeesToPaise,
} from "@godamse/utils";
import { EyeIcon, PlusIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
	useCreatePurchase,
	usePurchaseDetail,
	usePurchases,
	useStockBatches,
	useStockLedgers,
} from "@/hooks/use-inventory";
import { useProducts } from "@/hooks/use-products";
import { useSuppliers } from "@/hooks/use-suppliers";
import { useWarehouses } from "@/hooks/use-warehouses";
import { ApiClientError } from "@/lib/api";
import type { PurchaseRecord } from "@/services/inventory.service";
import type { ProductRecord } from "@/services/product.service";

type PurchaseLine = {
	id: string;
	productId: string;
	qtyReceived: string;
	unitCostRupees: string;
};

const getErrorMessage = (error: unknown): string =>
	error instanceof ApiClientError ? error.message : "Something went wrong";

const makeLineId = (): string => crypto.randomUUID();

const createEmptyLine = (defaultProductId = ""): PurchaseLine => ({
	id: makeLineId(),
	productId: defaultProductId,
	qtyReceived: "",
	unitCostRupees: "",
});

const formatDateTime = (value: string): string =>
	new Date(value).toLocaleString("en-IN", {
		day: "2-digit",
		month: "short",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});

const formatDateOnly = (value: string): string =>
	new Date(value).toLocaleDateString("en-IN", {
		day: "2-digit",
		month: "short",
		year: "numeric",
	});

const getLinePaise = (line: PurchaseLine): number => {
	const qty = Number(line.qtyReceived);
	const rupees = Number(line.unitCostRupees);
	if (!(Number.isFinite(qty) && qty > 0 && Number.isFinite(rupees))) {
		return 0;
	}
	if (rupees < 0) {
		return 0;
	}
	return qty * rupeesToPaise(rupees);
};

const validatePurchaseLines = (
	lines: PurchaseLine[]
): Array<{
	productId: string;
	qtyReceived: number;
	unitCostPaise: number;
}> | null => {
	const parsed: Array<{
		productId: string;
		qtyReceived: number;
		unitCostPaise: number;
	}> = [];

	for (const line of lines) {
		const qty = Number(line.qtyReceived);
		const unitCostRupees = Number(line.unitCostRupees);
		if (!line.productId) {
			return null;
		}
		if (!(Number.isInteger(qty) && qty > 0)) {
			return null;
		}
		if (!(Number.isFinite(unitCostRupees) && unitCostRupees >= 0)) {
			return null;
		}

		parsed.push({
			productId: line.productId,
			qtyReceived: qty,
			unitCostPaise: rupeesToPaise(unitCostRupees),
		});
	}

	return parsed.length > 0 ? parsed : null;
};

const formatQtyForProduct = (
	qty: number,
	product?: ProductRecord | null
): string => {
	if (!product) {
		return String(qty);
	}
	return formatPackQuantity(
		qty,
		product.packUnit,
		product.subUnit,
		product.unitsPerPack
	);
};

const getWarehouseFilterLabel = (
	warehouseMap: Map<string, string>,
	filterWarehouseId: string
): string => {
	if (filterWarehouseId === "__all__") {
		return "All Warehouses";
	}
	return warehouseMap.get(filterWarehouseId) ?? "All Warehouses";
};

const getMapLabel = (
	map: Map<string, string>,
	key: string
): string | undefined => (key ? map.get(key) : undefined);

type PurchaseDetailSheetProps = {
	onClose: () => void;
	purchaseId: string;
};

function PurchaseDetailSheet({
	onClose,
	purchaseId,
}: PurchaseDetailSheetProps) {
	const { data: detailData, isPending } = usePurchaseDetail(
		purchaseId,
		Boolean(purchaseId)
	);
	const purchaseDetail = detailData?.data;

	return (
		<Sheet
			onOpenChange={(open) => {
				if (!open) {
					onClose();
				}
			}}
			open={Boolean(purchaseId)}
		>
			<SheetContent className="overflow-y-auto sm:max-w-lg">
				<SheetHeader>
					<SheetTitle>Purchase Batches</SheetTitle>
					<SheetDescription>
						{purchaseDetail?.supplier?.name ?? "Supplier"} —{" "}
						{purchaseDetail?.purchaseDate ?? ""}
					</SheetDescription>
				</SheetHeader>
				<div className="space-y-4 p-4">
					{isPending || !purchaseDetail ? (
						<Skeleton className="h-40 w-full" />
					) : (
						<>
							<Card>
								<CardContent className="grid grid-cols-2 gap-3 pt-4 text-sm">
									<div>
										<p className="text-muted-foreground text-xs">Warehouse</p>
										<p className="font-medium">
											{purchaseDetail.warehouse?.name ??
												purchaseDetail.warehouseId}
										</p>
									</div>
									<div>
										<p className="text-muted-foreground text-xs">Invoice</p>
										<p className="font-medium">
											{purchaseDetail.supplierInvoiceNo || "—"}
										</p>
									</div>
									<div>
										<p className="text-muted-foreground text-xs">Total</p>
										<p className="font-semibold">
											{formatPaiseToINR(purchaseDetail.totalCostPaise)}
										</p>
									</div>
									<div>
										<p className="text-muted-foreground text-xs">Note</p>
										<p className="font-medium">{purchaseDetail.note || "—"}</p>
									</div>
								</CardContent>
							</Card>

							<Card>
								<CardHeader className="pb-2">
									<CardTitle className="text-sm">Created Batches</CardTitle>
								</CardHeader>
								<CardContent className="space-y-3 text-sm">
									{(purchaseDetail.batches ?? []).map((batch) => (
										<div
											className="flex items-center justify-between border-b pb-2 last:border-0 last:pb-0"
											key={batch._id}
										>
											<div>
												<p className="font-medium">
													{batch.product?.name ?? batch.productId}
												</p>
												<p className="text-muted-foreground text-xs">
													{formatQtyForProduct(
														batch.qtyRemaining,
														batch.product
													)}{" "}
													rem. of {batch.qtyReceived}
												</p>
											</div>
											<div className="text-right">
												<p className="font-medium">
													{formatPaiseToINR(batch.unitCostPaise)} / pack
												</p>
												<p className="text-muted-foreground text-xs">
													{formatPaiseToINR(
														batch.qtyReceived * batch.unitCostPaise
													)}
												</p>
											</div>
										</div>
									))}
								</CardContent>
							</Card>
						</>
					)}
				</div>
			</SheetContent>
		</Sheet>
	);
}

export default function PurchasesView() {
	const [filterWarehouseId, setFilterWarehouseId] = useState("__all__");
	const [onlyAvailableBatches, setOnlyAvailableBatches] = useState(true);
	const [selectedPurchaseId, setSelectedPurchaseId] = useState("");

	const [isDialogOpen, setIsDialogOpen] = useState(false);
	const [clientRequestId, setClientRequestId] = useState("");
	const [warehouseId, setWarehouseId] = useState("");
	const [supplierId, setSupplierId] = useState("");
	const [supplierInvoiceNo, setSupplierInvoiceNo] = useState("");
	const [purchaseDate, setPurchaseDate] = useState(getTodayDateKey());
	const [note, setNote] = useState("");
	const [lines, setLines] = useState<PurchaseLine[]>([]);

	const activeWarehouseFilter =
		filterWarehouseId === "__all__" ? undefined : filterWarehouseId;

	const { data: warehousesData } = useWarehouses({ limit: 50 });
	const { data: suppliersData } = useSuppliers({ limit: 50 });
	const { data: productsData } = useProducts({ limit: 100 });

	const warehouses = warehousesData?.data ?? [];
	const suppliers = suppliersData?.data ?? [];
	const products = productsData?.data ?? [];

	const warehouseMap = new Map(
		warehouses.map((wh) => [wh._id, `${wh.name} (${wh.code})`])
	);
	const supplierMap = new Map(suppliers.map((sup) => [sup._id, sup.name]));
	const productMap = new Map(
		products.map((prod) => [prod._id, `${prod.name} (${prod.sku})`])
	);

	const { data: purchasesData, isPending: isPurchasesPending } = usePurchases({
		warehouseId: activeWarehouseFilter,
		limit: 50,
	});
	const { data: batchesData, isPending: isBatchesPending } = useStockBatches({
		warehouseId: activeWarehouseFilter,
		onlyAvailable: onlyAvailableBatches,
		limit: 50,
	});
	const { data: ledgersData, isPending: isLedgersPending } = useStockLedgers({
		warehouseId: activeWarehouseFilter,
		limit: 50,
	});
	const createPurchaseMutation = useCreatePurchase();

	const openCreate = () => {
		setClientRequestId(makeLineId());
		setWarehouseId(activeWarehouseFilter ?? warehouses[0]?._id ?? "");
		setSupplierId(suppliers[0]?._id ?? "");
		setSupplierInvoiceNo("");
		setPurchaseDate(getTodayDateKey());
		setNote("");
		setLines([createEmptyLine(products[0]?._id ?? "")]);
		setIsDialogOpen(true);
	};

	const updateLine = (id: string, patch: Partial<PurchaseLine>) => {
		setLines((prev) =>
			prev.map((line) => (line.id === id ? { ...line, ...patch } : line))
		);
	};

	const addLine = () => {
		setLines((prev) => [...prev, createEmptyLine(products[0]?._id ?? "")]);
	};

	const removeLine = (id: string) => {
		setLines((prev) =>
			prev.length > 1 ? prev.filter((line) => line.id !== id) : prev
		);
	};

	const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		if (!(warehouseId && supplierId)) {
			toast.error("Select both warehouse and supplier");
			return;
		}

		const items = validatePurchaseLines(lines);
		if (!items) {
			toast.error("Check each product line: product, whole qty > 0, cost >= 0");
			return;
		}

		const purchasedAtIso = purchaseDate
			? new Date(`${purchaseDate}T09:00:00+05:30`).toISOString()
			: undefined;

		try {
			await createPurchaseMutation.mutateAsync({
				warehouseId,
				supplierId,
				supplierInvoiceNo: supplierInvoiceNo.trim() || undefined,
				purchasedAt: purchasedAtIso,
				note: note.trim() || undefined,
				clientRequestId: clientRequestId || undefined,
				items,
			});
			toast.success("Purchase batch recorded");
			setIsDialogOpen(false);
		} catch (error) {
			toast.error(getErrorMessage(error));
		}
	};

	const purchases: PurchaseRecord[] = purchasesData?.data ?? [];
	const batches = batchesData?.data ?? [];
	const ledgers = ledgersData?.data ?? [];
	const grandTotalPaise = lines.reduce(
		(sum, line) => sum + getLinePaise(line),
		0
	);
	const filterWarehouseLabel = getWarehouseFilterLabel(
		warehouseMap,
		filterWarehouseId
	);
	const selectedWarehouseLabel = getMapLabel(warehouseMap, warehouseId);
	const selectedSupplierLabel = getMapLabel(supplierMap, supplierId);

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h1 className="text-2xl font-bold">Purchases &amp; FIFO Batches</h1>
					<p className="text-muted-foreground text-sm">
						Record supplier stock receipts. Every purchase creates strict FIFO
						batches and append-only stock ledger entries. Freight is tracked
						separately in expenses.
					</p>
				</div>
				<Button onClick={openCreate} type="button">
					<PlusIcon className="mr-1.5 size-4" />
					Record Purchase
				</Button>
			</div>

			<div className="flex flex-wrap items-center gap-3">
				<Select
					onValueChange={(value) => {
						setFilterWarehouseId(value ?? "__all__");
					}}
					value={filterWarehouseId}
				>
					<SelectTrigger className="w-60">
						<SelectValue placeholder="All Warehouses">
							{filterWarehouseLabel}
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
			</div>

			<Tabs defaultValue="purchases">
				<TabsList>
					<TabsTrigger value="purchases">Purchases</TabsTrigger>
					<TabsTrigger value="batches">FIFO Batches</TabsTrigger>
					<TabsTrigger value="ledgers">Stock Ledger</TabsTrigger>
				</TabsList>

				<TabsContent className="pt-2" value="purchases">
					<Card>
						<CardHeader>
							<CardTitle className="text-base">Supplier Purchases</CardTitle>
							<CardDescription>
								{purchasesData?.pagination.total ?? 0} purchase receipt(s)
							</CardDescription>
						</CardHeader>
						<CardContent>
							{isPurchasesPending ? (
								<Skeleton className="h-40 w-full" />
							) : (
								<Table>
									<TableHeader>
										<TableRow>
											<TableHead>Date</TableHead>
											<TableHead>Warehouse</TableHead>
											<TableHead>Supplier</TableHead>
											<TableHead>Invoice No.</TableHead>
											<TableHead className="text-right">Lines</TableHead>
											<TableHead className="text-right">Total Cost</TableHead>
											<TableHead className="text-right">View</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{purchases.length > 0 ? (
											purchases.map((purchase) => (
												<TableRow key={purchase._id}>
													<TableCell>{purchase.purchaseDate}</TableCell>
													<TableCell>
														{purchase.warehouse
															? `${purchase.warehouse.name} (${purchase.warehouse.code})`
															: purchase.warehouseId}
													</TableCell>
													<TableCell>
														{purchase.supplier?.name ?? purchase.supplierId}
													</TableCell>
													<TableCell>
														{purchase.supplierInvoiceNo || "—"}
													</TableCell>
													<TableCell className="text-right">
														{purchase.itemCount}
													</TableCell>
													<TableCell className="text-right font-medium">
														{formatPaiseToINR(purchase.totalCostPaise)}
													</TableCell>
													<TableCell className="text-right">
														<Button
															onClick={() =>
																setSelectedPurchaseId(purchase._id)
															}
															size="icon-sm"
															title="View batches"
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
													No purchases recorded yet.
												</TableCell>
											</TableRow>
										)}
									</TableBody>
								</Table>
							)}
						</CardContent>
					</Card>
				</TabsContent>

				<TabsContent className="pt-2" value="batches">
					<Card>
						<CardHeader>
							<CardTitle className="text-base">
								Stock Batches (Strict FIFO)
							</CardTitle>
							<CardDescription>
								Oldest available batches appear first (purchasedAt ASC, _id
								ASC).
							</CardDescription>
							<div className="flex items-center gap-2 pt-2">
								<Switch
									checked={onlyAvailableBatches}
									id="fifo-only-available"
									onCheckedChange={setOnlyAvailableBatches}
								/>
								<Label htmlFor="fifo-only-available">
									Only available (qty &gt; 0)
								</Label>
							</div>
						</CardHeader>
						<CardContent>
							{isBatchesPending ? (
								<Skeleton className="h-40 w-full" />
							) : (
								<Table>
									<TableHeader>
										<TableRow>
											<TableHead>Purchased</TableHead>
											<TableHead>Warehouse</TableHead>
											<TableHead>Product</TableHead>
											<TableHead>Source</TableHead>
											<TableHead>Remaining / Received</TableHead>
											<TableHead className="text-right">Unit Cost</TableHead>
											<TableHead className="text-right">Batch Value</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{batches.length > 0 ? (
											batches.map((batch) => (
												<TableRow
													className={
														batch.qtyRemaining > 0 ? undefined : "opacity-60"
													}
													key={batch._id}
												>
													<TableCell>
														{formatDateOnly(batch.purchasedAt)}
													</TableCell>
													<TableCell>
														{batch.warehouse?.code ?? batch.warehouseId}
													</TableCell>
													<TableCell className="font-medium">
														{batch.product?.name ?? batch.productId}
													</TableCell>
													<TableCell>
														<Badge variant="outline">{batch.sourceType}</Badge>
													</TableCell>
													<TableCell>
														{formatQtyForProduct(
															batch.qtyRemaining,
															batch.product
														)}{" "}
														<span className="text-muted-foreground text-xs">
															/ {batch.qtyReceived}
														</span>
													</TableCell>
													<TableCell className="text-right">
														{formatPaiseToINR(batch.unitCostPaise)}
													</TableCell>
													<TableCell className="text-right font-medium">
														{formatPaiseToINR(
															batch.qtyRemaining * batch.unitCostPaise
														)}
													</TableCell>
												</TableRow>
											))
										) : (
											<TableRow>
												<TableCell
													className="text-muted-foreground py-8 text-center"
													colSpan={7}
												>
													No stock batches found.
												</TableCell>
											</TableRow>
										)}
									</TableBody>
								</Table>
							)}
						</CardContent>
					</Card>
				</TabsContent>

				<TabsContent className="pt-2" value="ledgers">
					<Card>
						<CardHeader>
							<CardTitle className="text-base">
								Append-Only Stock Ledger
							</CardTitle>
							<CardDescription>
								Immutable audit trail of every stock movement.
							</CardDescription>
						</CardHeader>
						<CardContent>
							{isLedgersPending ? (
								<Skeleton className="h-40 w-full" />
							) : (
								<Table>
									<TableHeader>
										<TableRow>
											<TableHead>Time</TableHead>
											<TableHead>Warehouse</TableHead>
											<TableHead>Product</TableHead>
											<TableHead>Type</TableHead>
											<TableHead className="text-right">Qty Change</TableHead>
											<TableHead className="text-right">Batch After</TableHead>
											<TableHead className="text-right">Unit Cost</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{ledgers.length > 0 ? (
											ledgers.map((entry) => (
												<TableRow key={entry._id}>
													<TableCell className="text-xs">
														{formatDateTime(entry.createdAt)}
													</TableCell>
													<TableCell>
														{entry.warehouse?.code ?? entry.warehouseId}
													</TableCell>
													<TableCell className="font-medium">
														{entry.product?.name ?? entry.productId}
													</TableCell>
													<TableCell>
														<Badge variant="secondary">{entry.type}</Badge>
													</TableCell>
													<TableCell className="text-right font-medium">
														{entry.qtyChange > 0
															? `+${entry.qtyChange}`
															: entry.qtyChange}
													</TableCell>
													<TableCell className="text-right">
														{entry.batchQtyAfter}
													</TableCell>
													<TableCell className="text-right">
														{formatPaiseToINR(entry.unitCostPaise)}
													</TableCell>
												</TableRow>
											))
										) : (
											<TableRow>
												<TableCell
													className="text-muted-foreground py-8 text-center"
													colSpan={7}
												>
													No ledger entries yet.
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

			<Dialog onOpenChange={setIsDialogOpen} open={isDialogOpen}>
				<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
					<DialogHeader>
						<DialogTitle>Record Supplier Purchase</DialogTitle>
						<DialogDescription>
							Creates separate FIFO batches per product line. Freight /
							transport is NOT included in unit cost.
						</DialogDescription>
					</DialogHeader>
					<form className="space-y-4" onSubmit={handleSubmit}>
						<div className="grid gap-4 sm:grid-cols-2">
							<div className="space-y-2">
								<Label htmlFor="pur-wh">Warehouse</Label>
								<Select
									onValueChange={(value) => {
										if (value) {
											setWarehouseId(value);
										}
									}}
									value={warehouseId}
								>
									<SelectTrigger className="w-full" id="pur-wh">
										<SelectValue placeholder="Select warehouse">
											{selectedWarehouseLabel}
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
								<Label htmlFor="pur-sup">Supplier</Label>
								<Select
									onValueChange={(value) => {
										if (value) {
											setSupplierId(value);
										}
									}}
									value={supplierId}
								>
									<SelectTrigger className="w-full" id="pur-sup">
										<SelectValue placeholder="Select supplier">
											{selectedSupplierLabel}
										</SelectValue>
									</SelectTrigger>
									<SelectContent>
										{suppliers.map((sup) => (
											<SelectItem key={sup._id} value={sup._id}>
												{sup.name}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							</div>
						</div>

						<div className="grid gap-4 sm:grid-cols-2">
							<div className="space-y-2">
								<Label htmlFor="pur-date">Purchase Date</Label>
								<Input
									id="pur-date"
									onChange={(e) => setPurchaseDate(e.target.value)}
									required
									type="date"
									value={purchaseDate}
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="pur-inv">Supplier Invoice No. (optional)</Label>
								<Input
									id="pur-inv"
									onChange={(e) => setSupplierInvoiceNo(e.target.value)}
									placeholder="INV-2026-001"
									value={supplierInvoiceNo}
								/>
							</div>
						</div>

						<div className="space-y-2">
							<div className="flex items-center justify-between">
								<p className="text-sm font-medium">Product Lines</p>
								<Button
									onClick={addLine}
									size="sm"
									type="button"
									variant="outline"
								>
									<PlusIcon className="mr-1 size-3.5" />
									Add Line
								</Button>
							</div>
							<div className="space-y-2">
								{lines.map((line) => {
									const productLabel = line.productId
										? productMap.get(line.productId)
										: undefined;
									return (
										<div
											className="grid gap-2 rounded-lg border p-3 sm:grid-cols-[1fr_100px_130px_auto]"
											key={line.id}
										>
											<Select
												onValueChange={(value) => {
													if (value) {
														updateLine(line.id, { productId: value });
													}
												}}
												value={line.productId}
											>
												<SelectTrigger className="w-full">
													<SelectValue placeholder="Product">
														{productLabel}
													</SelectValue>
												</SelectTrigger>
												<SelectContent>
													{products.map((prod) => (
														<SelectItem key={prod._id} value={prod._id}>
															{prod.name} ({prod.sku})
														</SelectItem>
													))}
												</SelectContent>
											</Select>
											<Input
												min={1}
												onChange={(e) =>
													updateLine(line.id, { qtyReceived: e.target.value })
												}
												placeholder="Qty"
												required
												step={1}
												type="number"
												value={line.qtyReceived}
											/>
											<Input
												min={0}
												onChange={(e) =>
													updateLine(line.id, {
														unitCostRupees: e.target.value,
													})
												}
												placeholder="Cost ₹/pack"
												required
												step="0.01"
												type="number"
												value={line.unitCostRupees}
											/>
											<Button
												disabled={lines.length <= 1}
												onClick={() => removeLine(line.id)}
												size="icon-sm"
												title="Remove line"
												type="button"
												variant="ghost"
											>
												<Trash2Icon className="text-destructive size-4" />
											</Button>
										</div>
									);
								})}
							</div>
							<div className="flex justify-end text-sm font-semibold">
								Total: {formatPaiseToINR(grandTotalPaise)}
							</div>
						</div>

						<div className="space-y-2">
							<Label htmlFor="pur-note">Note (optional)</Label>
							<Input
								id="pur-note"
								onChange={(e) => setNote(e.target.value)}
								placeholder="Batch remarks..."
								value={note}
							/>
						</div>

						<DialogFooter>
							<Button
								onClick={() => setIsDialogOpen(false)}
								type="button"
								variant="outline"
							>
								Cancel
							</Button>
							<Button disabled={createPurchaseMutation.isPending} type="submit">
								{createPurchaseMutation.isPending
									? "Recording..."
									: "Save Purchase"}
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>

			<PurchaseDetailSheet
				onClose={() => setSelectedPurchaseId("")}
				purchaseId={selectedPurchaseId}
			/>
		</div>
	);
}
