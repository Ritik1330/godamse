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
import { formatPaiseToINR } from "@godamse/utils";
import { PencilIcon, PlusIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ToggleActiveButton } from "@/components/owner/toggle-active-button";
import {
	useAssignCustomerEmployee,
	useCreateCustomer,
	useCustomerBalances,
	useCustomers,
	useDeactivateCustomer,
	useUpdateCustomer,
} from "@/hooks/use-customers";
import { useWarehouseStaff } from "@/hooks/use-employees";
import { useWarehouses } from "@/hooks/use-warehouses";
import { ApiClientError } from "@/lib/api";
import type { CustomerRecord } from "@/services/customer.service";

const EMPTY_FORM = {
	shopName: "",
	name: "",
	phone: "",
	gstin: "",
	address: "",
};

const getErrorMessage = (error: unknown): string =>
	error instanceof ApiClientError ? error.message : "Something went wrong";

export default function CustomersView() {
	const [search, setSearch] = useState("");
	const [includeInactive, setIncludeInactive] = useState(true);
	const [selectedWarehouseId, setSelectedWarehouseId] = useState("");
	const [onlyDue, setOnlyDue] = useState(false);
	const [isDialogOpen, setIsDialogOpen] = useState(false);
	const [editing, setEditing] = useState<CustomerRecord | null>(null);
	const [form, setForm] = useState(EMPTY_FORM);

	const { data, isPending } = useCustomers({
		search: search.trim() || undefined,
		includeInactive,
		limit: 50,
	});
	const { data: warehousesData } = useWarehouses({ limit: 50 });
	const warehouses = warehousesData?.data ?? [];
	const warehouseMap = new Map(
		warehouses.map((warehouse) => [
			warehouse._id,
			`${warehouse.name} (${warehouse.code})`,
		])
	);
	const activeWarehouseId = selectedWarehouseId || warehouses[0]?._id || "";
	const activeWarehouseLabel = activeWarehouseId
		? (warehouseMap.get(activeWarehouseId) ?? null)
		: null;

	const { data: balancesData, isPending: isBalancesPending } =
		useCustomerBalances(
			{
				warehouseId: activeWarehouseId,
				onlyDue,
				limit: 50,
			},
			Boolean(activeWarehouseId)
		);
	const { data: staffData } = useWarehouseStaff(
		activeWarehouseId,
		"active",
		Boolean(activeWarehouseId)
	);
	const activeStaff = staffData?.data ?? [];
	const staffMap = new Map(
		activeStaff.map((staff) => [
			staff.employeeId,
			staff.employee?.name ?? staff.employeeId,
		])
	);
	const assignMutation = useAssignCustomerEmployee();

	const createMutation = useCreateCustomer();
	const updateMutation = useUpdateCustomer();
	const deactivateMutation = useDeactivateCustomer();

	const openCreate = () => {
		setEditing(null);
		setForm(EMPTY_FORM);
		setIsDialogOpen(true);
	};

	const openEdit = (record: CustomerRecord) => {
		setEditing(record);
		setForm({
			shopName: record.shopName,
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
			shopName: form.shopName.trim(),
			name: form.name.trim(),
			phone: form.phone.trim() || undefined,
			gstin: form.gstin.trim().toUpperCase() || undefined,
			address: form.address.trim() || undefined,
		};

		try {
			if (editing) {
				await updateMutation.mutateAsync({ id: editing._id, payload });
				toast.success("Customer updated");
			} else {
				await createMutation.mutateAsync(payload);
				toast.success("Customer created");
			}
			setIsDialogOpen(false);
		} catch (error) {
			toast.error(getErrorMessage(error));
		}
	};

	const handleToggleActive = async (record: CustomerRecord) => {
		try {
			if (record.isActive) {
				await deactivateMutation.mutateAsync(record._id);
				toast.success("Customer deactivated");
			} else {
				await updateMutation.mutateAsync({
					id: record._id,
					payload: { isActive: true },
				});
				toast.success("Customer restored");
			}
		} catch (error) {
			toast.error(getErrorMessage(error));
		}
	};

	const customers = data?.data ?? [];
	const balances = balancesData?.data ?? [];
	const isSaving = createMutation.isPending || updateMutation.isPending;

	let balancesContent = (
		<Table>
			<TableHeader>
				<TableRow>
					<TableHead>Shop</TableHead>
					<TableHead>Assigned Employee</TableHead>
					<TableHead className="text-right">Balance Due</TableHead>
				</TableRow>
			</TableHeader>
			<TableBody>
				{balances.length > 0 ? (
					balances.map((entry) => (
						<TableRow key={entry._id}>
							<TableCell className="font-medium">
								{entry.customer?.shopName ?? entry.customerId}
							</TableCell>
							<TableCell>
								<Select
									onValueChange={async (value) => {
										try {
											await assignMutation.mutateAsync({
												customerId: entry.customerId,
												warehouseId: activeWarehouseId,
												assignedEmployeeId:
													value === "__unassigned__" ? null : value,
											});
											toast.success("Route employee updated");
										} catch (error) {
											toast.error(getErrorMessage(error));
										}
									}}
									value={entry.assignedEmployeeId ?? "__unassigned__"}
								>
									<SelectTrigger className="w-48">
										<SelectValue placeholder="Unassigned">
											{entry.assignedEmployeeId
												? (staffMap.get(entry.assignedEmployeeId) ??
													"Unassigned")
												: "Unassigned"}
										</SelectValue>
									</SelectTrigger>
									<SelectContent>
										<SelectItem value="__unassigned__">Unassigned</SelectItem>
										{activeStaff.map((staff) => (
											<SelectItem
												key={staff.employeeId}
												value={staff.employeeId}
											>
												{staff.employee?.name ?? staff.employeeId}
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							</TableCell>
							<TableCell className="text-right font-medium">
								{formatPaiseToINR(entry.balancePaise)}
							</TableCell>
						</TableRow>
					))
				) : (
					<TableRow>
						<TableCell
							className="text-muted-foreground py-8 text-center"
							colSpan={3}
						>
							No balances recorded for this warehouse yet.
						</TableCell>
					</TableRow>
				)}
			</TableBody>
		</Table>
	);

	if (!activeWarehouseId) {
		balancesContent = (
			<p className="text-muted-foreground py-8 text-center text-sm">
				Create a warehouse first to view shop balances.
			</p>
		);
	} else if (isBalancesPending) {
		balancesContent = <Skeleton className="h-40 w-full" />;
	}

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h1 className="text-2xl font-bold">Customers (Shops)</h1>
					<p className="text-muted-foreground text-sm">
						Centralized shop directory and per-warehouse market udhar balances.
					</p>
				</div>
				<Button onClick={openCreate} type="button">
					<PlusIcon className="mr-1.5 size-4" />
					Add Customer
				</Button>
			</div>

			<Tabs defaultValue="customers">
				<TabsList>
					<TabsTrigger value="customers">Shops Directory</TabsTrigger>
					<TabsTrigger value="balances">Warehouse Balances</TabsTrigger>
				</TabsList>

				<TabsContent className="pt-2" value="customers">
					<Card>
						<CardHeader>
							<CardTitle className="text-base">All Shops</CardTitle>
							<CardDescription>
								{data?.pagination.total ?? 0} total shop(s)
							</CardDescription>
							<div className="flex flex-wrap items-center gap-4 pt-2">
								<Input
									className="max-w-xs"
									onChange={(e) => setSearch(e.target.value)}
									placeholder="Search shop, owner, or phone..."
									value={search}
								/>
								<div className="flex items-center gap-2">
									<Switch
										checked={includeInactive}
										id="cust-inactive"
										onCheckedChange={setIncludeInactive}
									/>
									<Label htmlFor="cust-inactive">Show inactive</Label>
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
											<TableHead>Shop Name</TableHead>
											<TableHead>Owner / Contact</TableHead>
											<TableHead>Phone</TableHead>
											<TableHead>Address</TableHead>
											<TableHead>Status</TableHead>
											<TableHead className="text-right">Actions</TableHead>
										</TableRow>
									</TableHeader>
									<TableBody>
										{customers.length > 0 ? (
											customers.map((customer) => (
												<TableRow
													className={
														customer.isActive ? undefined : "opacity-60"
													}
													key={customer._id}
												>
													<TableCell className="font-medium">
														{customer.shopName}
													</TableCell>
													<TableCell>{customer.name}</TableCell>
													<TableCell>{customer.phone || "—"}</TableCell>
													<TableCell>{customer.address || "—"}</TableCell>
													<TableCell>
														<Badge
															variant={
																customer.isActive ? "default" : "secondary"
															}
														>
															{customer.isActive ? "Active" : "Inactive"}
														</Badge>
													</TableCell>
													<TableCell className="space-x-1 text-right">
														<Button
															onClick={() => openEdit(customer)}
															size="icon-sm"
															type="button"
															variant="ghost"
														>
															<PencilIcon className="size-4" />
														</Button>
														<ToggleActiveButton
															entityName="customer"
															isActive={customer.isActive}
															onToggle={() => handleToggleActive(customer)}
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
													No customers yet. Add your first shop.
												</TableCell>
											</TableRow>
										)}
									</TableBody>
								</Table>
							)}
						</CardContent>
					</Card>
				</TabsContent>

				<TabsContent className="pt-2" value="balances">
					<Card>
						<CardHeader>
							<CardTitle className="text-base">
								Per-Warehouse Udhar Balances
							</CardTitle>
							<CardDescription>
								Route assignments and shop dues are isolated per warehouse.
							</CardDescription>
							<div className="flex flex-wrap items-center gap-4 pt-2">
								<Select
									onValueChange={(value) => {
										if (value) {
											setSelectedWarehouseId(value);
										}
									}}
									value={activeWarehouseId}
								>
									<SelectTrigger className="w-56">
										<SelectValue placeholder="Select warehouse">
											{activeWarehouseLabel}
										</SelectValue>
									</SelectTrigger>
									<SelectContent>
										{warehouses.map((warehouse) => (
											<SelectItem key={warehouse._id} value={warehouse._id}>
												{warehouse.name} ({warehouse.code})
											</SelectItem>
										))}
									</SelectContent>
								</Select>
								<div className="flex items-center gap-2">
									<Switch
										checked={onlyDue}
										id="cust-only-due"
										onCheckedChange={setOnlyDue}
									/>
									<Label htmlFor="cust-only-due">Only due &gt; ₹0</Label>
								</div>
							</div>
						</CardHeader>
						<CardContent>{balancesContent}</CardContent>
					</Card>
				</TabsContent>
			</Tabs>

			<Dialog onOpenChange={setIsDialogOpen} open={isDialogOpen}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>
							{editing ? "Edit Customer" : "Add Customer"}
						</DialogTitle>
						<DialogDescription>
							Shop details for billing and credit tracking.
						</DialogDescription>
					</DialogHeader>
					<form className="space-y-4" onSubmit={handleSubmit}>
						<div className="grid gap-4 sm:grid-cols-2">
							<div className="space-y-2">
								<Label htmlFor="cust-shop">Shop Name</Label>
								<Input
									id="cust-shop"
									onChange={(e) =>
										setForm({ ...form, shopName: e.target.value })
									}
									placeholder="Gupta General Store"
									required
									value={form.shopName}
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="cust-name">Owner / Contact Name</Label>
								<Input
									id="cust-name"
									onChange={(e) => setForm({ ...form, name: e.target.value })}
									placeholder="Rajesh Gupta"
									required
									value={form.name}
								/>
							</div>
						</div>
						<div className="grid gap-4 sm:grid-cols-2">
							<div className="space-y-2">
								<Label htmlFor="cust-phone">Phone</Label>
								<Input
									id="cust-phone"
									onChange={(e) => setForm({ ...form, phone: e.target.value })}
									placeholder="+91 98765 43210"
									value={form.phone}
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="cust-gstin">GSTIN (optional)</Label>
								<Input
									id="cust-gstin"
									onChange={(e) => setForm({ ...form, gstin: e.target.value })}
									placeholder="27ABCDE1234F1Z5"
									value={form.gstin}
								/>
							</div>
						</div>
						<div className="space-y-2">
							<Label htmlFor="cust-address">Address</Label>
							<Input
								id="cust-address"
								onChange={(e) => setForm({ ...form, address: e.target.value })}
								placeholder="Main Bazaar Road"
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
								{isSaving ? "Saving..." : "Save Customer"}
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>
		</div>
	);
}
