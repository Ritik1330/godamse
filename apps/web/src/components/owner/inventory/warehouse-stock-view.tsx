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
import { Input } from "@godamse/ui/components/input";
import { Label } from "@godamse/ui/components/label";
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
import { formatPackQuantity, formatPaiseToINR } from "@godamse/utils";
import { ArrowLeftIcon, PlusIcon } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useState } from "react";
import {
	useStockBatches,
	useStockLedgers,
	useWarehouseStock,
} from "@/hooks/use-inventory";

type WarehouseStockViewProps = {
	warehouseId: string;
};

const formatDateOnly = (value: string | null): string => {
	if (!value) {
		return "—";
	}
	return new Date(value).toLocaleDateString("en-IN", {
		day: "2-digit",
		month: "short",
		year: "numeric",
	});
};

const formatDateTime = (value: string): string =>
	new Date(value).toLocaleString("en-IN", {
		day: "2-digit",
		month: "short",
		year: "numeric",
		hour: "2-digit",
		minute: "2-digit",
	});

const formatCostRange = (minPaise: number, maxPaise: number): string => {
	if (minPaise === maxPaise) {
		return formatPaiseToINR(minPaise);
	}
	return `${formatPaiseToINR(minPaise)} – ${formatPaiseToINR(maxPaise)}`;
};

export default function WarehouseStockView({
	warehouseId,
}: WarehouseStockViewProps) {
	const [search, setSearch] = useState("");
	const [includeOutOfStock, setIncludeOutOfStock] = useState(false);

	const { data: stockData, isPending: isStockPending } = useWarehouseStock(
		warehouseId,
		{
			search: search.trim() || undefined,
			includeOutOfStock,
		}
	);
	const { data: batchesData, isPending: isBatchesPending } = useStockBatches({
		warehouseId,
		onlyAvailable: true,
		limit: 100,
	});
	const { data: ledgersData, isPending: isLedgersPending } = useStockLedgers({
		warehouseId,
		limit: 100,
	});

	const warehouse = stockData?.data.warehouse;
	const summary = stockData?.data.summary;
	const items = stockData?.data.items ?? [];
	const batches = batchesData?.data ?? [];
	const ledgers = ledgersData?.data ?? [];

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="flex items-center gap-3">
					<Link href={"/owner/warehouses" as Route}>
						<Button size="icon-sm" type="button" variant="outline">
							<ArrowLeftIcon className="size-4" />
						</Button>
					</Link>
					<div>
						<h1 className="text-2xl font-bold">
							{warehouse ? `${warehouse.name} Stock` : "Warehouse Stock"}
						</h1>
						<p className="text-muted-foreground text-sm">
							Aggregated available quantity and strict FIFO batch valuation.
						</p>
					</div>
				</div>
				<Link href={"/owner/purchases" as Route}>
					<Button type="button">
						<PlusIcon className="mr-1.5 size-4" />
						Record Purchase
					</Button>
				</Link>
			</div>

			<div className="grid gap-4 sm:grid-cols-3">
				<Card>
					<CardHeader className="pb-2">
						<CardDescription>Active SKUs</CardDescription>
						<CardTitle className="text-2xl">{summary?.skuCount ?? 0}</CardTitle>
					</CardHeader>
				</Card>
				<Card>
					<CardHeader className="pb-2">
						<CardDescription>Total Packs Available</CardDescription>
						<CardTitle className="text-2xl">
							{summary?.totalQtyRemaining ?? 0}
						</CardTitle>
					</CardHeader>
				</Card>
				<Card>
					<CardHeader className="pb-2">
						<CardDescription>FIFO Stock Value</CardDescription>
						<CardTitle className="text-2xl">
							{formatPaiseToINR(summary?.totalStockValuePaise ?? 0)}
						</CardTitle>
					</CardHeader>
				</Card>
			</div>

			<Tabs defaultValue="summary">
				<TabsList>
					<TabsTrigger value="summary">Aggregated Stock</TabsTrigger>
					<TabsTrigger value="batches">
						FIFO Batches ({batches.length})
					</TabsTrigger>
					<TabsTrigger value="ledgers">
						Stock Ledger ({ledgers.length})
					</TabsTrigger>
				</TabsList>

				<TabsContent className="pt-2" value="summary">
					<Card>
						<CardHeader>
							<CardTitle className="text-base">Available Inventory</CardTitle>
							<div className="flex flex-wrap items-center gap-4 pt-2">
								<Input
									className="max-w-xs"
									onChange={(e) => setSearch(e.target.value)}
									placeholder="Search product or SKU..."
									value={search}
								/>
								<div className="flex items-center gap-2">
									<Switch
										checked={includeOutOfStock}
										id="stock-oos"
										onCheckedChange={setIncludeOutOfStock}
									/>
									<Label htmlFor="stock-oos">Show out of stock</Label>
								</div>
							</div>
						</CardHeader>
						<CardContent>
							{isStockPending ? (
								<Skeleton className="h-40 w-full" />
							) : (
								<Table>
									<TableHeader>
										<TableRow>
											<TableHead>Product</TableHead>
											<TableHead>Available Qty</TableHead>
											<TableHead className="text-right">Batches</TableHead>
											<TableHead>Oldest Batch</TableHead>
											<TableHead className="text-right">Cost Range</TableHead>
											<TableHead className="text-right">FIFO Value</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{items.length > 0 ? (
											items.map((item) => (
												<TableRow
													className={
														item.qtyRemaining > 0 ? undefined : "opacity-60"
													}
													key={item.productId}
												>
													<TableCell className="font-medium">
														{item.product.name}{" "}
														<Badge className="ml-1" variant="outline">
															{item.product.sku}
														</Badge>
													</TableCell>
													<TableCell>
														{formatPackQuantity(
															item.qtyRemaining,
															item.product.packUnit,
															item.product.subUnit,
															item.product.unitsPerPack
														)}
													</TableCell>
													<TableCell className="text-right">
														{item.batchCount}
													</TableCell>
													<TableCell>
														{formatDateOnly(item.oldestBatchAt)}
													</TableCell>
													<TableCell className="text-right">
														{item.qtyRemaining > 0
															? formatCostRange(
																	item.minUnitCostPaise,
																	item.maxUnitCostPaise
																)
															: "—"}
													</TableCell>
													<TableCell className="text-right font-medium">
														{formatPaiseToINR(item.stockValuePaise)}
													</TableCell>
												</TableRow>
											))
										) : (
											<TableRow>
												<TableCell
													className="text-muted-foreground py-8 text-center"
													colSpan={6}
												>
													No stock in this warehouse yet.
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
								Active Batches (Oldest First)
							</CardTitle>
							<CardDescription>
								FIFO deduction order: purchasedAt ASC, _id ASC.
							</CardDescription>
						</CardHeader>
						<CardContent>
							{isBatchesPending ? (
								<Skeleton className="h-40 w-full" />
							) : (
								<Table>
									<TableHeader>
										<TableRow>
											<TableHead>Purchased</TableHead>
											<TableHead>Product</TableHead>
											<TableHead>Supplier</TableHead>
											<TableHead>Remaining</TableHead>
											<TableHead className="text-right">Unit Cost</TableHead>
											<TableHead className="text-right">Value</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{batches.length > 0 ? (
											batches.map((batch) => (
												<TableRow key={batch._id}>
													<TableCell>
														{formatDateOnly(batch.purchasedAt)}
													</TableCell>
													<TableCell className="font-medium">
														{batch.product?.name ?? batch.productId}
													</TableCell>
													<TableCell>{batch.supplier?.name ?? "—"}</TableCell>
													<TableCell>
														{batch.product
															? formatPackQuantity(
																	batch.qtyRemaining,
																	batch.product.packUnit,
																	batch.product.subUnit,
																	batch.product.unitsPerPack
																)
															: batch.qtyRemaining}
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
													colSpan={6}
												>
													No active batches in this warehouse.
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
								Warehouse Stock Ledger
							</CardTitle>
						</CardHeader>
						<CardContent>
							{isLedgersPending ? (
								<Skeleton className="h-40 w-full" />
							) : (
								<Table>
									<TableHeader>
										<TableRow>
											<TableHead>Time</TableHead>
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
													colSpan={6}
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
		</div>
	);
}
