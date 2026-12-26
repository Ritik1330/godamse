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
import { formatPaiseToINR } from "@godamse/utils";
import {
	HistoryIcon,
	MessageCircleIcon,
	PencilIcon,
	PlusIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ToggleActiveButton } from "@/components/owner/toggle-active-button";
import {
	useAssignCustomerEmployee,
	useCreateCustomer,
	useCustomerBalances,
	useCustomerLedger,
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
	warehouseId: "",
	assignedEmployeeId: "",
};

type CustomerLedgerSheetProps = {
	customer: CustomerRecord | null;
	onClose: () => void;
};

function CustomerLedgerSheet({ customer, onClose }: CustomerLedgerSheetProps) {
	const { data, isPending } = useCustomerLedger(
		customer?._id ?? "",
		undefined,
		Boolean(customer)
	);
	const ledger = data?.data;

	return (
		<Sheet
			onOpenChange={(open) => {
				if (!open) {
					onClose();
				}
			}}
			open={Boolean(customer)}
		>
			<SheetContent className="overflow-y-auto sm:max-w-lg">
				<SheetHeader>
					<SheetTitle>{customer?.shopName ?? "Shop"} — Udhar Ledger</SheetTitle>
					<SheetDescription>
						{customer?.name} {customer?.phone ? `· ${customer.phone}` : ""}
					</SheetDescription>
				</SheetHeader>
				<div className="space-y-4 p-4">
					{isPending || !ledger ? (
						<Skeleton className="h-40 w-full" />
					) : (
						<>
							<Card>
								<CardContent className="flex flex-wrap items-center justify-between gap-3 pt-4">
									<div>
										<p className="text-muted-foreground text-xs">
											Total Pending Udhar
										</p>
										<p className="text-2xl font-bold">
											{formatPaiseToINR(ledger.totalDuePaise)}
										</p>
									</div>
									<a
										href={ledger.whatsappUrl}
										rel="noopener noreferrer"
										target="_blank"
									>
										<Button size="sm" type="button" variant="outline">
											<MessageCircleIcon className="mr-1.5 size-4" />
											Send Statement
										</Button>
									</a>
								</CardContent>
							</Card>

							<Card>
								<CardHeader className="pb-2">
									<CardTitle className="text-sm">Transactions</CardTitle>
								</CardHeader>
								<CardContent className="space-y-2 text-sm">
									{ledger.entries.length > 0 ? (
										ledger.entries.map((entry) => (
											<div
												className="flex items-center justify-between border-b pb-2 last:border-0 last:pb-0"
												key={entry._id}
											>
												<div>
													<p className="font-medium">
														{entry.type === "CREDIT_SALE"
															? "Credit Bill"
															: "Collection"}
													</p>
													<p className="text-muted-foreground text-xs">
														{new Date(entry.createdAt).toLocaleDateString(
															"en-IN"
														)}
														{entry.note ? ` · ${entry.note}` : ""}
													</p>
												</div>
												<div className="text-right">
													<p className="font-semibold">
														{entry.amountPaise > 0 ? "+" : ""}
														{formatPaiseToINR(entry.amountPaise)}
													</p>
													<p className="text-muted-foreground text-xs">
														Bal: {formatPaiseToINR(entry.balanceAfterPaise)}
													</p>
												</div>
											</div>
										))
									) : (
										<p className="text-muted-foreground text-xs">
											No credit transactions yet.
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

const getErrorMessage = (error: unknown): string =>
	error instanceof ApiClientError ? error.message : "Something went wrong";

type CustomerFormState = typeof EMPTY_FORM;

type CustomerInitAssignmentFieldsProps = {
	form: CustomerFormState;
	formStaff: Array<{
		employee?: { name: string } | null;
		employeeId: string;
	}>;
	formStaffMap: Map<string, string>;
	onChange: (next: CustomerFormState) => void;
	warehouseMap: Map<string, string>;
	warehouses: Array<{ _id: string; code: string; name: string }>;
};

function CustomerInitAssignmentFields({
	form,
	formStaff,
	formStaffMap,
	onChange,
	warehouseMap,
	warehouses,
}: CustomerInitAssignmentFieldsProps) {
	const initWarehouseLabel = form.warehouseId
		? (warehouseMap.get(form.warehouseId) ?? "None")
		: "None";
	const initEmployeeLabel = form.assignedEmployeeId
		? (formStaffMap.get(form.assignedEmployeeId) ?? "Unassigned")
		: "Unassigned";

	return (
		<div className="grid gap-4 sm:grid-cols-2">
			<div className="space-y-2">
				<Label htmlFor="cust-init-wh">Initial Warehouse (optional)</Label>
				<Select
					onValueChange={(value) => {
						onChange({
							...form,
							warehouseId: !value || value === "__none__" ? "" : value,
							assignedEmployeeId: "",
						});
					}}
					value={form.warehouseId || "__none__"}
				>
					<SelectTrigger className="w-full" id="cust-init-wh">
						<SelectValue placeholder="None">{initWarehouseLabel}</SelectValue>
					</SelectTrigger>
					<SelectContent>
						<SelectItem value="__none__">None</SelectItem>
						{warehouses.map((wh) => (
							<SelectItem key={wh._id} value={wh._id}>
								{wh.name} ({wh.code})
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			</div>
			<div className="space-y-2">
				<Label htmlFor="cust-init-emp">Assigned Employee (optional)</Label>
				<Select
					disabled={!form.warehouseId}
					onValueChange={(value) => {
						onChange({
							...form,
							assignedEmployeeId: !value || value === "__none__" ? "" : value,
						});
					}}
					value={form.assignedEmployeeId || "__none__"}
				>
					<SelectTrigger className="w-full" id="cust-init-emp">
						<SelectValue placeholder="Unassigned">
							{initEmployeeLabel}
						</SelectValue>
					</SelectTrigger>
					<SelectContent>
						<SelectItem value="__none__">Unassigned</SelectItem>
						{formStaff.map((staff) => (
							<SelectItem key={staff.employeeId} value={staff.employeeId}>
								{staff.employee?.name ?? staff.employeeId}
							</SelectItem>
						))}
					</SelectContent>
				</Select>
			</div>
		</div>
	);
}

const buildCustomerBasePayload = (form: CustomerFormState) => ({
	shopName: form.shopName.trim(),
	name: form.name.trim(),
	phone: form.phone.trim() || undefined,
	gstin: form.gstin.trim().toUpperCase() || undefined,
	address: form.address.trim() || undefined,
});

type CustomerBalancesContentProps = {
	activeStaff: Array<{
		employee?: { name: string } | null;
		employeeId: string;
	}>;
	activeWarehouseId: string;
	balances: Array<{
		_id: string;
		assignedEmployeeId?: string | null;
		balancePaise: number;
		customer?: { shopName: string } | null;
		customerId: string;
	}>;
	isBalancesPending: boolean;
	onAssignEmployee: (
		customerId: string,
		assignedEmployeeId: string | null
	) => Promise<void>;
	staffMap: Map<string, string>;
};

function CustomerBalancesContent({
	activeStaff,
	activeWarehouseId,
	balances,
	isBalancesPending,
	onAssignEmployee,
	staffMap,
}: CustomerBalancesContentProps) {
	if (!activeWarehouseId) {
		return (
			<p className="text-muted-foreground py-8 text-center text-sm">
				Create a warehouse first to view shop balances.
			</p>
		);
	}
	if (isBalancesPending) {
		return <Skeleton className="h-40 w-full" />;
	}

	return (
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
					balances.map((entry) => {
						const assignedLabel = entry.assignedEmployeeId
							? (staffMap.get(entry.assignedEmployeeId) ?? "Unassigned")
							: "Unassigned";

						return (
							<TableRow key={entry._id}>
								<TableCell className="font-medium">
									{entry.customer?.shopName ?? entry.customerId}
								</TableCell>
								<TableCell>
									<Select
										onValueChange={(value) => {
											onAssignEmployee(
												entry.customerId,
												value === "__unassigned__" ? null : value
											);
										}}
										value={entry.assignedEmployeeId ?? "__unassigned__"}
									>
										<SelectTrigger className="w-48">
											<SelectValue placeholder="Unassigned">
												{assignedLabel}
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
						);
					})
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
}

export default function CustomersView() {
	const [search, setSearch] = useState("");
	const [includeInactive, setIncludeInactive] = useState(true);
	const [selectedWarehouseId, setSelectedWarehouseId] = useState("");
	const [onlyDue, setOnlyDue] = useState(false);
	const [isDialogOpen, setIsDialogOpen] = useState(false);
	const [editing, setEditing] = useState<CustomerRecord | null>(null);
	const [ledgerTarget, setLedgerTarget] = useState<CustomerRecord | null>(null);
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

	const { data: formStaffData } = useWarehouseStaff(
		form.warehouseId,
		"active",
		isDialogOpen && !editing && Boolean(form.warehouseId)
	);
	const formStaff = formStaffData?.data ?? [];
	const formStaffMap = new Map(
		formStaff.map((staff) => [
			staff.employeeId,
			staff.employee?.name ?? staff.employeeId,
		])
	);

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
			warehouseId: "",
			assignedEmployeeId: "",
		});
		setIsDialogOpen(true);
	};

	const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		const basePayload = buildCustomerBasePayload(form);

		try {
			if (editing) {
				await updateMutation.mutateAsync({
					id: editing._id,
					payload: basePayload,
				});
				toast.success("Customer updated");
			} else {
				await createMutation.mutateAsync({
					...basePayload,
					warehouseId: form.warehouseId || undefined,
					assignedEmployeeId: form.assignedEmployeeId || undefined,
				});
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

	const handleAssignEmployee = async (
		customerId: string,
		assignedEmployeeId: string | null
	) => {
		try {
			await assignMutation.mutateAsync({
				customerId,
				warehouseId: activeWarehouseId,
				assignedEmployeeId,
			});
			toast.success("Route employee updated");
		} catch (error) {
			toast.error(getErrorMessage(error));
		}
	};

	const customers = data?.data ?? [];
	const balances = balancesData?.data ?? [];
	const isSaving = createMutation.isPending || updateMutation.isPending;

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
															onClick={() => setLedgerTarget(customer)}
															size="icon-sm"
															title="View udhar ledger"
															type="button"
															variant="ghost"
														>
															<HistoryIcon className="size-4" />
														</Button>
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
						<CardContent>
							<CustomerBalancesContent
								activeStaff={activeStaff}
								activeWarehouseId={activeWarehouseId}
								balances={balances}
								isBalancesPending={isBalancesPending}
								onAssignEmployee={handleAssignEmployee}
								staffMap={staffMap}
							/>
						</CardContent>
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
						{editing ? null : (
							<CustomerInitAssignmentFields
								form={form}
								formStaff={formStaff}
								formStaffMap={formStaffMap}
								onChange={setForm}
								warehouseMap={warehouseMap}
								warehouses={warehouses}
							/>
						)}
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

			<CustomerLedgerSheet
				customer={ledgerTarget}
				onClose={() => setLedgerTarget(null)}
			/>
		</div>
	);
}
