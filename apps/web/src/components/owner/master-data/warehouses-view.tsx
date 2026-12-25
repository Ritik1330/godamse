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
import { BoxesIcon, PencilIcon, PlusIcon, UsersIcon } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { useState } from "react";
import { toast } from "sonner";
import { ToggleActiveButton } from "@/components/owner/toggle-active-button";
import {
	useCreateWarehouse,
	useDeactivateWarehouse,
	useUpdateWarehouse,
	useWarehouses,
} from "@/hooks/use-warehouses";
import { ApiClientError } from "@/lib/api";
import type { WarehouseRecord } from "@/services/warehouse.service";

const EMPTY_FORM = {
	name: "",
	code: "",
	address: "",
	phone: "",
	upiId: "",
};

const getErrorMessage = (error: unknown): string =>
	error instanceof ApiClientError ? error.message : "Something went wrong";

export default function WarehousesView() {
	const [search, setSearch] = useState("");
	const [includeInactive, setIncludeInactive] = useState(true);
	const [isDialogOpen, setIsDialogOpen] = useState(false);
	const [editing, setEditing] = useState<WarehouseRecord | null>(null);
	const [form, setForm] = useState(EMPTY_FORM);

	const { data, isPending } = useWarehouses({
		search: search.trim() || undefined,
		includeInactive,
		limit: 50,
	});
	const createMutation = useCreateWarehouse();
	const updateMutation = useUpdateWarehouse();
	const deactivateMutation = useDeactivateWarehouse();

	const openCreate = () => {
		setEditing(null);
		setForm(EMPTY_FORM);
		setIsDialogOpen(true);
	};

	const openEdit = (record: WarehouseRecord) => {
		setEditing(record);
		setForm({
			name: record.name,
			code: record.code,
			address: record.address ?? "",
			phone: record.phone ?? "",
			upiId: record.upiId ?? "",
		});
		setIsDialogOpen(true);
	};

	const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		const payload = {
			name: form.name.trim(),
			code: form.code.trim().toUpperCase(),
			address: form.address.trim() || undefined,
			phone: form.phone.trim() || undefined,
			upiId: form.upiId.trim() || undefined,
		};

		try {
			if (editing) {
				await updateMutation.mutateAsync({ id: editing._id, payload });
				toast.success("Warehouse updated");
			} else {
				await createMutation.mutateAsync(payload);
				toast.success("Warehouse created");
			}
			setIsDialogOpen(false);
		} catch (error) {
			toast.error(getErrorMessage(error));
		}
	};

	const handleToggleActive = async (record: WarehouseRecord) => {
		try {
			if (record.isActive) {
				await deactivateMutation.mutateAsync(record._id);
				toast.success("Warehouse deactivated");
			} else {
				await updateMutation.mutateAsync({
					id: record._id,
					payload: { isActive: true },
				});
				toast.success("Warehouse restored");
			}
		} catch (error) {
			toast.error(getErrorMessage(error));
		}
	};

	const warehouses = data?.data ?? [];
	const isSaving = createMutation.isPending || updateMutation.isPending;

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h1 className="text-2xl font-bold">Warehouses</h1>
					<p className="text-muted-foreground text-sm">
						Stock and money are tracked independently per warehouse (no org-wide
						UPI).
					</p>
				</div>
				<Button onClick={openCreate} type="button">
					<PlusIcon className="mr-1.5 size-4" />
					Add Warehouse
				</Button>
			</div>

			<Card>
				<CardHeader>
					<CardTitle className="text-base">All Warehouses</CardTitle>
					<CardDescription>
						{data?.pagination.total ?? 0} total warehouse(s)
					</CardDescription>
					<div className="flex flex-wrap items-center gap-4 pt-2">
						<Input
							className="max-w-xs"
							onChange={(e) => setSearch(e.target.value)}
							placeholder="Search name, code, or address..."
							value={search}
						/>
						<div className="flex items-center gap-2">
							<Switch
								checked={includeInactive}
								id="wh-inactive"
								onCheckedChange={setIncludeInactive}
							/>
							<Label htmlFor="wh-inactive">Show inactive</Label>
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
									<TableHead>Code</TableHead>
									<TableHead>Phone</TableHead>
									<TableHead>Warehouse UPI</TableHead>
									<TableHead>Status</TableHead>
									<TableHead className="text-right">Actions</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{warehouses.length > 0 ? (
									warehouses.map((warehouse) => (
										<TableRow
											className={warehouse.isActive ? undefined : "opacity-60"}
											key={warehouse._id}
										>
											<TableCell className="font-medium">
												<Link
													className="hover:underline"
													href={`/owner/warehouses/${warehouse._id}` as Route}
												>
													{warehouse.name}
												</Link>
											</TableCell>
											<TableCell>
												<Badge variant="outline">{warehouse.code}</Badge>
											</TableCell>
											<TableCell>{warehouse.phone || "—"}</TableCell>
											<TableCell>{warehouse.upiId || "—"}</TableCell>
											<TableCell>
												<Badge
													variant={warehouse.isActive ? "default" : "secondary"}
												>
													{warehouse.isActive ? "Active" : "Inactive"}
												</Badge>
											</TableCell>
											<TableCell className="space-x-1 text-right">
												<Link
													href={
														`/owner/warehouses/${warehouse._id}/stock` as Route
													}
												>
													<Button
														size="icon-sm"
														title="View stock"
														type="button"
														variant="ghost"
													>
														<BoxesIcon className="size-4" />
													</Button>
												</Link>
												<Link
													href={
														`/owner/warehouses/${warehouse._id}/employees` as Route
													}
												>
													<Button
														size="icon-sm"
														title="Manage staff"
														type="button"
														variant="ghost"
													>
														<UsersIcon className="size-4" />
													</Button>
												</Link>
												<Button
													onClick={() => openEdit(warehouse)}
													size="icon-sm"
													type="button"
													variant="ghost"
												>
													<PencilIcon className="size-4" />
												</Button>
												<ToggleActiveButton
													entityName="warehouse"
													isActive={warehouse.isActive}
													onToggle={() => handleToggleActive(warehouse)}
												/>
											</TableCell>
										</TableRow>
									))
								) : (
									<TableRow>
										<TableCell
											className="text-muted-foreground py-8 text-center"
											colSpan={6}
										>
											No warehouses found. Create your first warehouse.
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
							{editing ? "Edit Warehouse" : "Add Warehouse"}
						</DialogTitle>
						<DialogDescription>
							Configure warehouse details and optional warehouse-specific UPI.
						</DialogDescription>
					</DialogHeader>
					<form className="space-y-4" onSubmit={handleSubmit}>
						<div className="grid gap-4 sm:grid-cols-2">
							<div className="space-y-2">
								<Label htmlFor="wh-name">Name</Label>
								<Input
									id="wh-name"
									onChange={(e) => setForm({ ...form, name: e.target.value })}
									placeholder="Main Godown"
									required
									value={form.name}
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="wh-code">Code</Label>
								<Input
									id="wh-code"
									onChange={(e) => setForm({ ...form, code: e.target.value })}
									placeholder="WH-01"
									required
									value={form.code}
								/>
							</div>
						</div>
						<div className="space-y-2">
							<Label htmlFor="wh-phone">Phone</Label>
							<Input
								id="wh-phone"
								onChange={(e) => setForm({ ...form, phone: e.target.value })}
								placeholder="+91 98765 43210"
								value={form.phone}
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="wh-upi">Warehouse UPI ID (optional)</Label>
							<Input
								id="wh-upi"
								onChange={(e) => setForm({ ...form, upiId: e.target.value })}
								placeholder="godown1@upi"
								value={form.upiId}
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="wh-address">Address</Label>
							<Input
								id="wh-address"
								onChange={(e) => setForm({ ...form, address: e.target.value })}
								placeholder="Industrial Area, Phase 2"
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
								{isSaving ? "Saving..." : "Save Warehouse"}
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>
		</div>
	);
}
