"use client";

import { Button } from "@godamse/ui/components/button";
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
import { formatPackQuantity, formatPaiseToINR } from "@godamse/utils";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useWarehouseStaff } from "@/hooks/use-employees";
import { useWarehouseStock } from "@/hooks/use-inventory";
import { useDispatchBucket } from "@/hooks/use-sales";
import { ApiClientError } from "@/lib/api";
import type { WarehouseRecord } from "@/services/warehouse.service";

type DispatchLine = {
	id: string;
	productId: string;
	qty: string;
};

type DispatchBucketDialogProps = {
	lockedWarehouseId?: string;
	onOpenChange: (open: boolean) => void;
	open: boolean;
	warehouses: WarehouseRecord[];
};

const makeId = (): string => crypto.randomUUID();

const getErrorMessage = (error: unknown): string =>
	error instanceof ApiClientError ? error.message : "Something went wrong";

const formatCostRange = (minPaise: number, maxPaise: number): string => {
	if (minPaise === maxPaise) {
		return formatPaiseToINR(minPaise);
	}
	return `${formatPaiseToINR(minPaise)}–${formatPaiseToINR(maxPaise)}`;
};

export function DispatchBucketDialog({
	lockedWarehouseId,
	onOpenChange,
	open,
	warehouses,
}: DispatchBucketDialogProps) {
	const [clientRequestId, setClientRequestId] = useState(makeId);
	const [warehouseId, setWarehouseId] = useState(
		lockedWarehouseId ?? warehouses[0]?._id ?? ""
	);
	const [employeeId, setEmployeeId] = useState("");
	const [note, setNote] = useState("");
	const [lines, setLines] = useState<DispatchLine[]>([
		{ id: makeId(), productId: "", qty: "" },
	]);

	const activeWarehouseId =
		lockedWarehouseId ?? (warehouseId || warehouses[0]?._id || "");
	const { data: staffData } = useWarehouseStaff(
		activeWarehouseId,
		"active",
		open && Boolean(activeWarehouseId)
	);
	const { data: stockData } = useWarehouseStock(
		activeWarehouseId,
		{ includeOutOfStock: false },
		open && Boolean(activeWarehouseId)
	);

	const activeStaff = staffData?.data ?? [];
	const stockItems = stockData?.data.items ?? [];

	const warehouseMap = new Map(
		warehouses.map((wh) => [wh._id, `${wh.name} (${wh.code})`])
	);
	const staffMap = new Map(
		activeStaff.map((st) => [
			st.employeeId,
			`${st.employee?.name ?? st.employeeId} (${st.role})`,
		])
	);
	const stockMap = new Map(stockItems.map((item) => [item.productId, item]));
	const dispatchMutation = useDispatchBucket();

	const handleWarehouseChange = (value: string | null) => {
		if (!value) {
			return;
		}
		setWarehouseId(value);
		setEmployeeId("");
		setLines([{ id: makeId(), productId: "", qty: "" }]);
	};

	const updateLine = (id: string, patch: Partial<DispatchLine>) => {
		setLines((prev) =>
			prev.map((line) => (line.id === id ? { ...line, ...patch } : line))
		);
	};

	const resetAndClose = () => {
		setClientRequestId(makeId());
		setEmployeeId("");
		setNote("");
		setLines([{ id: makeId(), productId: "", qty: "" }]);
		onOpenChange(false);
	};

	const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		if (!(activeWarehouseId && employeeId)) {
			toast.error("Select warehouse and worker");
			return;
		}

		const items: Array<{ productId: string; qty: number }> = [];
		for (const line of lines) {
			const qty = Number(line.qty);
			if (!(line.productId && Number.isInteger(qty) && qty > 0)) {
				toast.error("Select a product and enter whole quantity > 0");
				return;
			}
			items.push({ productId: line.productId, qty });
		}

		try {
			await dispatchMutation.mutateAsync({
				warehouseId: activeWarehouseId,
				employeeId,
				items,
				note: note.trim() || undefined,
				clientRequestId,
			});
			toast.success("Morning bucket dispatched (FIFO deducted)");
			resetAndClose();
		} catch (error) {
			toast.error(getErrorMessage(error));
		}
	};

	const selectedWarehouseLabel = activeWarehouseId
		? (warehouseMap.get(activeWarehouseId) ?? null)
		: null;
	const selectedEmployeeLabel = employeeId
		? (staffMap.get(employeeId) ?? null)
		: null;

	return (
		<Dialog onOpenChange={onOpenChange} open={open}>
			<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle>Morning Bucket Dispatch</DialogTitle>
					<DialogDescription>
						Deducts warehouse FIFO stock into worker&apos;s daily bucket.
						Blocked if worker already has an OPEN bucket.
					</DialogDescription>
				</DialogHeader>
				<form className="space-y-4" onSubmit={handleSubmit}>
					<div
						className={
							lockedWarehouseId ? "grid gap-4" : "grid gap-4 sm:grid-cols-2"
						}
					>
						{lockedWarehouseId ? null : (
							<div className="space-y-2">
								<Label htmlFor="disp-wh">Warehouse</Label>
								<Select
									onValueChange={handleWarehouseChange}
									value={activeWarehouseId}
								>
									<SelectTrigger className="w-full" id="disp-wh">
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
						)}
						<div className="space-y-2">
							<Label htmlFor="disp-emp">Active Worker</Label>
							<Select
								onValueChange={(value) => {
									if (value) {
										setEmployeeId(value);
									}
								}}
								value={employeeId}
							>
								<SelectTrigger className="w-full" id="disp-emp">
									<SelectValue placeholder="Select worker">
										{selectedEmployeeLabel}
									</SelectValue>
								</SelectTrigger>
								<SelectContent>
									{activeStaff.map((st) => (
										<SelectItem key={st.employeeId} value={st.employeeId}>
											{st.employee?.name ?? st.employeeId} ({st.role})
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
					</div>

					<div className="space-y-2">
						<div className="flex items-center justify-between">
							<p className="text-sm font-medium">Products to Dispatch</p>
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
								Add Line
							</Button>
						</div>
						{lines.map((line) => {
							const entry = line.productId
								? stockMap.get(line.productId)
								: undefined;
							const selectedLabel = entry
								? `${entry.product.name} (${entry.product.sku}) — ${entry.qtyRemaining} ${entry.product.packUnit}`
								: undefined;

							return (
								<div className="space-y-1 rounded-lg border p-3" key={line.id}>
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
											max={entry?.qtyRemaining}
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
									{entry ? (
										<p className="text-muted-foreground text-xs">
											Available:{" "}
											{formatPackQuantity(
												entry.qtyRemaining,
												entry.product.packUnit,
												entry.product.subUnit,
												entry.product.unitsPerPack
											)}
										</p>
									) : null}
								</div>
							);
						})}
					</div>

					<div className="space-y-2">
						<Label htmlFor="disp-note">Note (optional)</Label>
						<Input
							id="disp-note"
							onChange={(e) => setNote(e.target.value)}
							placeholder="Route or vehicle note..."
							value={note}
						/>
					</div>

					<DialogFooter>
						<Button onClick={resetAndClose} type="button" variant="outline">
							Cancel
						</Button>
						<Button disabled={dispatchMutation.isPending} type="submit">
							{dispatchMutation.isPending ? "Dispatching..." : "Dispatch Stock"}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
