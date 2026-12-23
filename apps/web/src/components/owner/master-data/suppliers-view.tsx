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
import { PencilIcon, PlusIcon, RotateCcwIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
	useCreateSupplier,
	useDeactivateSupplier,
	useSuppliers,
	useUpdateSupplier,
} from "@/hooks/use-suppliers";
import { ApiClientError } from "@/lib/api";
import type { SupplierRecord } from "@/services/supplier.service";

const EMPTY_FORM = {
	name: "",
	phone: "",
	gstin: "",
	address: "",
};

const getErrorMessage = (error: unknown): string =>
	error instanceof ApiClientError ? error.message : "Something went wrong";

export default function SuppliersView() {
	const [search, setSearch] = useState("");
	const [includeInactive, setIncludeInactive] = useState(false);
	const [isDialogOpen, setIsDialogOpen] = useState(false);
	const [editing, setEditing] = useState<SupplierRecord | null>(null);
	const [form, setForm] = useState(EMPTY_FORM);

	const { data, isPending } = useSuppliers({
		search: search.trim() || undefined,
		includeInactive,
		limit: 50,
	});
	const createMutation = useCreateSupplier();
	const updateMutation = useUpdateSupplier();
	const deactivateMutation = useDeactivateSupplier();

	const openCreate = () => {
		setEditing(null);
		setForm(EMPTY_FORM);
		setIsDialogOpen(true);
	};

	const openEdit = (record: SupplierRecord) => {
		setEditing(record);
		setForm({
			name: record.name,
			phone: record.phone ?? "",
			gstin: record.gstin ?? "",
			address: record.address ?? "",
		});
		setIsDialogOpen(true);
	};

	const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		const payload = {
			name: form.name.trim(),
			phone: form.phone.trim() || undefined,
			gstin: form.gstin.trim().toUpperCase() || undefined,
			address: form.address.trim() || undefined,
		};

		try {
			if (editing) {
				await updateMutation.mutateAsync({ id: editing._id, payload });
				toast.success("Supplier updated");
			} else {
				await createMutation.mutateAsync(payload);
				toast.success("Supplier created");
			}
			setIsDialogOpen(false);
		} catch (error) {
			toast.error(getErrorMessage(error));
		}
	};

	const handleToggleActive = async (record: SupplierRecord) => {
		try {
			if (record.isActive) {
				await deactivateMutation.mutateAsync(record._id);
				toast.success("Supplier deactivated");
			} else {
				await updateMutation.mutateAsync({
					id: record._id,
					payload: { isActive: true },
				});
				toast.success("Supplier restored");
			}
		} catch (error) {
			toast.error(getErrorMessage(error));
		}
	};

	const suppliers = data?.data ?? [];
	const isSaving = createMutation.isPending || updateMutation.isPending;

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h1 className="text-2xl font-bold">Suppliers</h1>
					<p className="text-muted-foreground text-sm">
						Centralized beverage suppliers and distributors for purchase
						batches.
					</p>
				</div>
				<Button onClick={openCreate} type="button">
					<PlusIcon className="mr-1.5 size-4" />
					Add Supplier
				</Button>
			</div>

			<Card>
				<CardHeader>
					<CardTitle className="text-base">All Suppliers</CardTitle>
					<CardDescription>
						{data?.pagination.total ?? 0} total supplier(s)
					</CardDescription>
					<div className="flex flex-wrap items-center gap-4 pt-2">
						<Input
							className="max-w-xs"
							onChange={(e) => setSearch(e.target.value)}
							placeholder="Search name, phone, or GSTIN..."
							value={search}
						/>
						<div className="flex items-center gap-2">
							<Switch
								checked={includeInactive}
								id="sup-inactive"
								onCheckedChange={setIncludeInactive}
							/>
							<Label htmlFor="sup-inactive">Show inactive</Label>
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
									<TableHead>Name</TableHead>
									<TableHead>Phone</TableHead>
									<TableHead>GSTIN</TableHead>
									<TableHead>Address</TableHead>
									<TableHead>Status</TableHead>
									<TableHead className="text-right">Actions</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{suppliers.length > 0 ? (
									suppliers.map((supplier) => (
										<TableRow key={supplier._id}>
											<TableCell className="font-medium">
												{supplier.name}
											</TableCell>
											<TableCell>{supplier.phone || "—"}</TableCell>
											<TableCell>{supplier.gstin || "—"}</TableCell>
											<TableCell>{supplier.address || "—"}</TableCell>
											<TableCell>
												<Badge
													variant={supplier.isActive ? "default" : "secondary"}
												>
													{supplier.isActive ? "Active" : "Inactive"}
												</Badge>
											</TableCell>
											<TableCell className="space-x-1 text-right">
												<Button
													onClick={() => openEdit(supplier)}
													size="icon-sm"
													type="button"
													variant="ghost"
												>
													<PencilIcon className="size-4" />
												</Button>
												<Button
													onClick={() => handleToggleActive(supplier)}
													size="icon-sm"
													type="button"
													variant="ghost"
												>
													{supplier.isActive ? (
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
											colSpan={6}
										>
											No suppliers yet. Add your first supplier.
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
							{editing ? "Edit Supplier" : "Add Supplier"}
						</DialogTitle>
						<DialogDescription>
							Supplier contact and GST details.
						</DialogDescription>
					</DialogHeader>
					<form className="space-y-4" onSubmit={handleSubmit}>
						<div className="space-y-2">
							<Label htmlFor="sup-name">Supplier Name</Label>
							<Input
								id="sup-name"
								onChange={(e) => setForm({ ...form, name: e.target.value })}
								placeholder="Reliance Consumer Products"
								required
								value={form.name}
							/>
						</div>
						<div className="grid gap-4 sm:grid-cols-2">
							<div className="space-y-2">
								<Label htmlFor="sup-phone">Phone</Label>
								<Input
									id="sup-phone"
									onChange={(e) => setForm({ ...form, phone: e.target.value })}
									placeholder="+91 98765 43210"
									value={form.phone}
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="sup-gstin">GSTIN</Label>
								<Input
									id="sup-gstin"
									onChange={(e) => setForm({ ...form, gstin: e.target.value })}
									placeholder="27ABCDE1234F1Z5"
									value={form.gstin}
								/>
							</div>
						</div>
						<div className="space-y-2">
							<Label htmlFor="sup-address">Address</Label>
							<Input
								id="sup-address"
								onChange={(e) => setForm({ ...form, address: e.target.value })}
								placeholder="Plant / Depot Address"
								value={form.address}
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
							<Button disabled={isSaving} type="submit">
								{isSaving ? "Saving..." : "Save Supplier"}
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>
		</div>
	);
}
