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
	formatPackQuantity,
	formatPaiseToINR,
	rupeesToPaise,
} from "@godamse/utils";
import { PencilIcon, PlusIcon, RotateCcwIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
	useCreateProduct,
	useDeactivateProduct,
	useProducts,
	useUpdateProduct,
} from "@/hooks/use-products";
import { ApiClientError } from "@/lib/api";
import type { ProductRecord } from "@/services/product.service";

const EMPTY_FORM = {
	name: "",
	sku: "",
	packUnit: "case",
	subUnit: "bottle",
	unitsPerPack: "24",
	defaultSellingPriceRupees: "",
	cgstPercent: "0",
	sgstPercent: "0",
};

const getErrorMessage = (error: unknown): string =>
	error instanceof ApiClientError ? error.message : "Something went wrong";

const hasPrice = (value: number | null | undefined): value is number =>
	typeof value === "number";

const buildProductBase = (form: typeof EMPTY_FORM) => ({
	name: form.name.trim(),
	sku: form.sku.trim().toUpperCase(),
	packUnit: form.packUnit.trim() || "case",
	cgstPercent: Number(form.cgstPercent) || 0,
	sgstPercent: Number(form.sgstPercent) || 0,
});

const parseOptionalNumber = (value: string): number | undefined => {
	const trimmed = value.trim();
	return trimmed ? Number(trimmed) : undefined;
};

const parseOptionalPaise = (value: string): number | undefined => {
	const parsed = parseOptionalNumber(value);
	return parsed === undefined ? undefined : rupeesToPaise(parsed);
};

export default function ProductsView() {
	const [search, setSearch] = useState("");
	const [includeInactive, setIncludeInactive] = useState(false);
	const [isDialogOpen, setIsDialogOpen] = useState(false);
	const [editing, setEditing] = useState<ProductRecord | null>(null);
	const [form, setForm] = useState(EMPTY_FORM);

	const { data, isPending } = useProducts({
		search: search.trim() || undefined,
		includeInactive,
		limit: 50,
	});
	const createMutation = useCreateProduct();
	const updateMutation = useUpdateProduct();
	const deactivateMutation = useDeactivateProduct();

	const openCreate = () => {
		setEditing(null);
		setForm(EMPTY_FORM);
		setIsDialogOpen(true);
	};

	const openEdit = (record: ProductRecord) => {
		setEditing(record);
		setForm({
			name: record.name,
			sku: record.sku,
			packUnit: record.packUnit,
			subUnit: record.subUnit ?? "",
			unitsPerPack: record.unitsPerPack ? String(record.unitsPerPack) : "",
			defaultSellingPriceRupees: hasPrice(record.defaultSellingPricePaise)
				? String(record.defaultSellingPricePaise / 100)
				: "",
			cgstPercent: String(record.cgstPercent),
			sgstPercent: String(record.sgstPercent),
		});
		setIsDialogOpen(true);
	};

	const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		const basePayload = buildProductBase(form);
		const subUnit = form.subUnit.trim();
		const unitsPerPack = parseOptionalNumber(form.unitsPerPack);
		const defaultSellingPricePaise = parseOptionalPaise(
			form.defaultSellingPriceRupees
		);

		try {
			if (editing) {
				await updateMutation.mutateAsync({
					id: editing._id,
					payload: {
						...basePayload,
						subUnit: subUnit || null,
						unitsPerPack: unitsPerPack ?? null,
						defaultSellingPricePaise: defaultSellingPricePaise ?? null,
					},
				});
				toast.success("Product updated");
			} else {
				await createMutation.mutateAsync({
					...basePayload,
					subUnit: subUnit || undefined,
					unitsPerPack,
					defaultSellingPricePaise,
				});
				toast.success("Product created");
			}
			setIsDialogOpen(false);
		} catch (error) {
			toast.error(getErrorMessage(error));
		}
	};

	const handleToggleActive = async (record: ProductRecord) => {
		try {
			if (record.isActive) {
				await deactivateMutation.mutateAsync(record._id);
				toast.success("Product deactivated");
			} else {
				await updateMutation.mutateAsync({
					id: record._id,
					payload: { isActive: true },
				});
				toast.success("Product restored");
			}
		} catch (error) {
			toast.error(getErrorMessage(error));
		}
	};

	const products = data?.data ?? [];
	const isSaving = createMutation.isPending || updateMutation.isPending;

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h1 className="text-2xl font-bold">Products</h1>
					<p className="text-muted-foreground text-sm">
						Pack units, display-only sub-units, GST-inclusive reference price,
						and tax rates. Purchase cost is tracked per FIFO batch.
					</p>
				</div>
				<Button onClick={openCreate} type="button">
					<PlusIcon className="mr-1.5 size-4" />
					Add Product
				</Button>
			</div>

			<Card>
				<CardHeader>
					<CardTitle className="text-base">Product Catalog</CardTitle>
					<CardDescription>
						{data?.pagination.total ?? 0} total product(s)
					</CardDescription>
					<div className="flex flex-wrap items-center gap-4 pt-2">
						<Input
							className="max-w-xs"
							onChange={(e) => setSearch(e.target.value)}
							placeholder="Search product name or SKU..."
							value={search}
						/>
						<div className="flex items-center gap-2">
							<Switch
								checked={includeInactive}
								id="prod-inactive"
								onCheckedChange={setIncludeInactive}
							/>
							<Label htmlFor="prod-inactive">Show inactive</Label>
						</div>
					</div>
				</CardHeader>
				<CardContent>
					{isPending ? (
						<Skeleton className="h-40 w-full" />
					) : (
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Product</TableHead>
									<TableHead>SKU</TableHead>
									<TableHead>Pack Display (1 pack)</TableHead>
									<TableHead>Ref. Price (incl. GST)</TableHead>
									<TableHead>GST (CGST+SGST)</TableHead>
									<TableHead>Status</TableHead>
									<TableHead className="text-right">Actions</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{products.length > 0 ? (
									products.map((product) => (
										<TableRow key={product._id}>
											<TableCell className="font-medium">
												{product.name}
											</TableCell>
											<TableCell>
												<Badge variant="outline">{product.sku}</Badge>
											</TableCell>
											<TableCell>
												{formatPackQuantity(
													1,
													product.packUnit,
													product.subUnit,
													product.unitsPerPack
												)}
											</TableCell>
											<TableCell>
												{hasPrice(product.defaultSellingPricePaise)
													? formatPaiseToINR(product.defaultSellingPricePaise)
													: "—"}
											</TableCell>
											<TableCell>
												{product.cgstPercent + product.sgstPercent}% (
												{product.cgstPercent}+{product.sgstPercent})
											</TableCell>
											<TableCell>
												<Badge
													variant={product.isActive ? "default" : "secondary"}
												>
													{product.isActive ? "Active" : "Inactive"}
												</Badge>
											</TableCell>
											<TableCell className="space-x-1 text-right">
												<Button
													onClick={() => openEdit(product)}
													size="icon-sm"
													type="button"
													variant="ghost"
												>
													<PencilIcon className="size-4" />
												</Button>
												<Button
													onClick={() => handleToggleActive(product)}
													size="icon-sm"
													type="button"
													variant="ghost"
												>
													{product.isActive ? (
														<Trash2Icon className="text-destructive size-4" />
													) : (
														<RotateCcwIcon className="size-4" />
													)}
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
											No products yet. Add your first Campa SKU.
										</TableCell>
									</TableRow>
								)}
							</TableBody>
						</Table>
					)}
				</CardContent>
			</Card>

			<Dialog onOpenChange={setIsDialogOpen} open={isDialogOpen}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>
							{editing ? "Edit Product" : "Add Product"}
						</DialogTitle>
						<DialogDescription>
							All selling prices are GST-inclusive. Reference price is optional.
						</DialogDescription>
					</DialogHeader>
					<form className="space-y-4" onSubmit={handleSubmit}>
						<div className="grid gap-4 sm:grid-cols-2">
							<div className="space-y-2">
								<Label htmlFor="prod-name">Product Name</Label>
								<Input
									id="prod-name"
									onChange={(e) => setForm({ ...form, name: e.target.value })}
									placeholder="Campa Cola 200ml"
									required
									value={form.name}
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="prod-sku">SKU</Label>
								<Input
									id="prod-sku"
									onChange={(e) => setForm({ ...form, sku: e.target.value })}
									placeholder="CC-200-24"
									required
									value={form.sku}
								/>
							</div>
						</div>
						<div className="grid gap-4 sm:grid-cols-3">
							<div className="space-y-2">
								<Label htmlFor="prod-pack">Pack Unit</Label>
								<Input
									id="prod-pack"
									onChange={(e) =>
										setForm({ ...form, packUnit: e.target.value })
									}
									placeholder="case"
									required
									value={form.packUnit}
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="prod-sub">Sub-Unit (display)</Label>
								<Input
									id="prod-sub"
									onChange={(e) =>
										setForm({ ...form, subUnit: e.target.value })
									}
									placeholder="bottle"
									value={form.subUnit}
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="prod-upp">Units / Pack</Label>
								<Input
									id="prod-upp"
									min={1}
									onChange={(e) =>
										setForm({ ...form, unitsPerPack: e.target.value })
									}
									placeholder="24"
									type="number"
									value={form.unitsPerPack}
								/>
							</div>
						</div>
						<div className="grid gap-4 sm:grid-cols-3">
							<div className="space-y-2">
								<Label htmlFor="prod-price">Ref. Price (₹)</Label>
								<Input
									id="prod-price"
									min={0}
									onChange={(e) =>
										setForm({
											...form,
											defaultSellingPriceRupees: e.target.value,
										})
									}
									placeholder="Optional"
									step="0.01"
									type="number"
									value={form.defaultSellingPriceRupees}
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="prod-cgst">CGST %</Label>
								<Input
									id="prod-cgst"
									max={50}
									min={0}
									onChange={(e) =>
										setForm({ ...form, cgstPercent: e.target.value })
									}
									step="0.01"
									type="number"
									value={form.cgstPercent}
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="prod-sgst">SGST %</Label>
								<Input
									id="prod-sgst"
									max={50}
									min={0}
									onChange={(e) =>
										setForm({ ...form, sgstPercent: e.target.value })
									}
									step="0.01"
									type="number"
									value={form.sgstPercent}
								/>
							</div>
						</div>
						<DialogFooter>
							<Button
								onClick={() => setIsDialogOpen(false)}
								type="button"
								variant="outline"
							>
								Cancel
							</Button>
							<Button disabled={isSaving} type="submit">
								{isSaving ? "Saving..." : "Save Product"}
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>
		</div>
	);
}
