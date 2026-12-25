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
	ArrowRightLeftIcon,
	PencilIcon,
	PlusIcon,
	UserPlusIcon,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { ToggleActiveButton } from "@/components/owner/toggle-active-button";
import {
	useAssignEmployee,
	useCreateEmployee,
	useDeactivateEmployee,
	useEmployees,
	useTransferEmployee,
	useUpdateEmployee,
} from "@/hooks/use-employees";
import { useWarehouses } from "@/hooks/use-warehouses";
import { ApiClientError } from "@/lib/api";
import { authClient } from "@/lib/auth-client";
import type {
	EmployeeRecord,
	WarehouseRole,
} from "@/services/employee.service";

const EMPTY_FORM = {
	name: "",
	phone: "",
	userId: "",
	warehouseId: "",
	role: "WORKER" as WarehouseRole,
};

const ROLE_LABELS: Record<WarehouseRole, string> = {
	WORKER: "Worker",
	MANAGER: "Manager",
};

const getErrorMessage = (error: unknown): string =>
	error instanceof ApiClientError ? error.message : "Something went wrong";

const getOptionalPhone = (user: unknown): string => {
	if (typeof user !== "object" || user === null) {
		return "";
	}
	if ("phoneNumber" in user && typeof user.phoneNumber === "string") {
		return user.phoneNumber;
	}
	if ("phone" in user && typeof user.phone === "string") {
		return user.phone;
	}
	return "";
};

type MemberOption = {
	email: string;
	name: string;
	phone: string;
	role: string;
	userId: string;
};

type EmployeeFormState = {
	name: string;
	phone: string;
	role: WarehouseRole;
	userId: string;
	warehouseId: string;
};

const getMapLabel = (
	map: Map<string, string>,
	key: string
): string | undefined => (key ? map.get(key) : undefined);

const getSelectedMemberLabel = (
	memberMap: Map<string, MemberOption>,
	userId: string
): string => {
	const member = userId ? memberMap.get(userId) : undefined;
	if (!member) {
		return "No login (Field worker only)";
	}
	return `${member.name} (${member.email})`;
};

const applyMemberSelection = (
	prev: EmployeeFormState,
	value: string | null,
	memberMap: Map<string, MemberOption>,
	isEditing: boolean
): EmployeeFormState => {
	const nextUserId = !value || value === "__none__" ? "" : value;
	const selectedMember = nextUserId ? memberMap.get(nextUserId) : undefined;
	if (!selectedMember) {
		return { ...prev, userId: nextUserId };
	}

	const shouldUpdateName = !(isEditing && prev.name.trim());
	const shouldUpdatePhone =
		Boolean(selectedMember.phone) && !(isEditing && prev.phone.trim());

	return {
		...prev,
		userId: nextUserId,
		name: shouldUpdateName ? selectedMember.name : prev.name,
		phone: shouldUpdatePhone ? selectedMember.phone : prev.phone,
	};
};

type EmployeeTableRowProps = {
	employee: EmployeeRecord;
	memberMap: Map<string, MemberOption>;
	onAssign: (employee: EmployeeRecord) => void;
	onEdit: (employee: EmployeeRecord) => void;
	onToggleActive: (employee: EmployeeRecord) => void;
	onTransfer: (employee: EmployeeRecord) => void;
};

function EmployeeTableRow({
	employee,
	memberMap,
	onAssign,
	onEdit,
	onToggleActive,
	onTransfer,
}: EmployeeTableRowProps) {
	const activeList = employee.activeWarehouses ?? [];
	const linkedMember = employee.userId
		? memberMap.get(employee.userId)
		: undefined;

	return (
		<TableRow className={employee.isActive ? undefined : "opacity-60"}>
			<TableCell className="font-medium">{employee.name}</TableCell>
			<TableCell>{employee.phone || "—"}</TableCell>
			<TableCell>
				{employee.userId ? (
					<Badge variant="outline">
						{linkedMember ? linkedMember.email : "Linked"}
					</Badge>
				) : (
					<span className="text-muted-foreground text-xs">Field only</span>
				)}
			</TableCell>
			<TableCell>
				<div className="flex flex-wrap gap-1">
					{activeList.length > 0 ? (
						activeList.map((wh) => (
							<Badge key={wh._id} variant="secondary">
								{wh.warehouseCode || wh.warehouseName} ({wh.role})
							</Badge>
						))
					) : (
						<span className="text-muted-foreground text-xs">Unassigned</span>
					)}
				</div>
			</TableCell>
			<TableCell>
				<Badge variant={employee.isActive ? "default" : "secondary"}>
					{employee.isActive ? "Active" : "Inactive"}
				</Badge>
			</TableCell>
			<TableCell className="space-x-1 text-right">
				{employee.isActive ? (
					<Button
						onClick={() => onAssign(employee)}
						size="icon-sm"
						title="Assign to warehouse"
						type="button"
						variant="ghost"
					>
						<UserPlusIcon className="size-4" />
					</Button>
				) : null}
				{employee.isActive && activeList.length > 0 ? (
					<Button
						onClick={() => onTransfer(employee)}
						size="icon-sm"
						title="Transfer warehouse"
						type="button"
						variant="ghost"
					>
						<ArrowRightLeftIcon className="size-4" />
					</Button>
				) : null}
				<Button
					onClick={() => onEdit(employee)}
					size="icon-sm"
					type="button"
					variant="ghost"
				>
					<PencilIcon className="size-4" />
				</Button>
				<ToggleActiveButton
					entityName="employee"
					isActive={employee.isActive}
					onToggle={() => onToggleActive(employee)}
				/>
			</TableCell>
		</TableRow>
	);
}

export default function EmployeesView() {
	const [search, setSearch] = useState("");
	const [includeInactive, setIncludeInactive] = useState(true);

	const [isFormOpen, setIsFormOpen] = useState(false);
	const [editing, setEditing] = useState<EmployeeRecord | null>(null);
	const [form, setForm] = useState(EMPTY_FORM);

	const [assignTarget, setAssignTarget] = useState<EmployeeRecord | null>(null);
	const [assignWarehouseId, setAssignWarehouseId] = useState("");
	const [assignRole, setAssignRole] = useState<WarehouseRole>("WORKER");

	const [transferTarget, setTransferTarget] = useState<EmployeeRecord | null>(
		null
	);
	const [fromWarehouseId, setFromWarehouseId] = useState("");
	const [toWarehouseId, setToWarehouseId] = useState("");
	const [transferRole, setTransferRole] = useState<WarehouseRole>("WORKER");

	const { data, isPending } = useEmployees({
		search: search.trim() || undefined,
		includeInactive,
		limit: 50,
	});
	const { data: activeOrg } = authClient.useActiveOrganization();
	const memberOptions: MemberOption[] = (activeOrg?.members ?? []).map(
		(member) => ({
			userId: member.userId,
			name: member.user.name,
			email: member.user.email,
			phone: getOptionalPhone(member.user),
			role: member.role,
		})
	);
	const memberMap = new Map(memberOptions.map((item) => [item.userId, item]));

	const { data: warehousesData } = useWarehouses({ limit: 50 });
	const warehouses = warehousesData?.data ?? [];
	const warehouseMap = new Map(
		warehouses.map((wh) => [wh._id, `${wh.name} (${wh.code})`])
	);
	const transferFromMap = new Map(
		(transferTarget?.activeWarehouses ?? []).map((wh) => [
			wh.warehouseId,
			`${wh.warehouseName} (${wh.warehouseCode})`,
		])
	);

	const createMutation = useCreateEmployee();
	const updateMutation = useUpdateEmployee();
	const deactivateMutation = useDeactivateEmployee();
	const assignMutation = useAssignEmployee();
	const transferMutation = useTransferEmployee();

	const openCreate = () => {
		setEditing(null);
		setForm(EMPTY_FORM);
		setIsFormOpen(true);
	};

	const openEdit = (record: EmployeeRecord) => {
		setEditing(record);
		setForm({
			name: record.name,
			phone: record.phone ?? "",
			userId: record.userId ?? "",
			warehouseId: "",
			role: "WORKER",
		});
		setIsFormOpen(true);
	};

	const openAssign = (record: EmployeeRecord) => {
		setAssignTarget(record);
		setAssignWarehouseId(warehouses[0]?._id ?? "");
		setAssignRole("WORKER");
	};

	const openTransfer = (record: EmployeeRecord) => {
		const activeList = record.activeWarehouses ?? [];
		const defaultFrom = activeList[0]?.warehouseId ?? "";
		const defaultTo =
			warehouses.find((wh) => wh._id !== defaultFrom)?._id ?? "";
		setTransferTarget(record);
		setFromWarehouseId(defaultFrom);
		setToWarehouseId(defaultTo);
		setTransferRole(activeList[0]?.role ?? "WORKER");
	};

	const handleSubmitForm = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		const userIdValue = form.userId.trim() || null;

		try {
			if (editing) {
				await updateMutation.mutateAsync({
					id: editing._id,
					payload: {
						name: form.name.trim(),
						phone: form.phone.trim() || undefined,
						userId: userIdValue,
					},
				});
				toast.success("Employee updated");
			} else {
				await createMutation.mutateAsync({
					name: form.name.trim(),
					phone: form.phone.trim() || undefined,
					userId: userIdValue,
					warehouseId: form.warehouseId || undefined,
					role: form.role,
				});
				toast.success("Employee created");
			}
			setIsFormOpen(false);
		} catch (error) {
			toast.error(getErrorMessage(error));
		}
	};

	const handleAssign = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		if (!(assignTarget && assignWarehouseId)) {
			toast.error("Select a warehouse");
			return;
		}

		try {
			await assignMutation.mutateAsync({
				id: assignTarget._id,
				payload: { warehouseId: assignWarehouseId, role: assignRole },
			});
			setAssignTarget(null);
			toast.success("Employee assigned to warehouse");
		} catch (error) {
			toast.error(getErrorMessage(error));
		}
	};

	const handleTransfer = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		if (!(transferTarget && fromWarehouseId && toWarehouseId)) {
			toast.error("Select both source and target warehouses");
			return;
		}

		try {
			await transferMutation.mutateAsync({
				id: transferTarget._id,
				payload: {
					fromWarehouseId,
					toWarehouseId,
					role: transferRole,
				},
			});
			setTransferTarget(null);
			toast.success("Employee transferred successfully");
		} catch (error) {
			toast.error(getErrorMessage(error));
		}
	};

	const handleToggleActive = async (record: EmployeeRecord) => {
		try {
			if (record.isActive) {
				await deactivateMutation.mutateAsync(record._id);
				toast.success("Employee deactivated");
			} else {
				await updateMutation.mutateAsync({
					id: record._id,
					payload: { isActive: true },
				});
				toast.success("Employee restored");
			}
		} catch (error) {
			toast.error(getErrorMessage(error));
		}
	};

	const handleSelectMember = (value: string | null) => {
		setForm((prev) =>
			applyMemberSelection(prev, value, memberMap, Boolean(editing))
		);
	};

	const employees = data?.data ?? [];
	const isSaving = createMutation.isPending || updateMutation.isPending;

	const selectedMemberLabel = getSelectedMemberLabel(memberMap, form.userId);
	const selectedInitialWarehouseLabel = getMapLabel(
		warehouseMap,
		form.warehouseId
	);
	const selectedAssignWarehouseLabel = getMapLabel(
		warehouseMap,
		assignWarehouseId
	);
	const selectedTransferFromLabel = getMapLabel(
		transferFromMap,
		fromWarehouseId
	);
	const selectedTransferToLabel = getMapLabel(warehouseMap, toWarehouseId);

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h1 className="text-2xl font-bold">Employees</h1>
					<p className="text-muted-foreground text-sm">
						Single-account staff directory, optional app login linking, and
						warehouse transfers.
					</p>
				</div>
				<Button onClick={openCreate} type="button">
					<PlusIcon className="mr-1.5 size-4" />
					Add Employee
				</Button>
			</div>

			<Card>
				<CardHeader>
					<CardTitle className="text-base">Organization Staff</CardTitle>
					<CardDescription>
						{data?.pagination.total ?? 0} total employee(s)
					</CardDescription>
					<div className="flex flex-wrap items-center gap-4 pt-2">
						<Input
							className="max-w-xs"
							onChange={(e) => setSearch(e.target.value)}
							placeholder="Search employee name or phone..."
							value={search}
						/>
						<div className="flex items-center gap-2">
							<Switch
								checked={includeInactive}
								id="emp-inactive"
								onCheckedChange={setIncludeInactive}
							/>
							<Label htmlFor="emp-inactive">Show inactive</Label>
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
									<TableHead>App Login</TableHead>
									<TableHead>Active Warehouses</TableHead>
									<TableHead>Status</TableHead>
									<TableHead className="text-right">Actions</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{employees.length > 0 ? (
									employees.map((employee) => (
										<EmployeeTableRow
											employee={employee}
											key={employee._id}
											memberMap={memberMap}
											onAssign={openAssign}
											onEdit={openEdit}
											onToggleActive={handleToggleActive}
											onTransfer={openTransfer}
										/>
									))
								) : (
									<TableRow>
										<TableCell
											className="text-muted-foreground py-8 text-center"
											colSpan={6}
										>
											No employees yet. Add your first worker or manager.
										</TableCell>
									</TableRow>
								)}
							</TableBody>
						</Table>
					)}
				</CardContent>
			</Card>

			<Dialog onOpenChange={setIsFormOpen} open={isFormOpen}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>
							{editing ? "Edit Employee" : "Add Employee"}
						</DialogTitle>
						<DialogDescription>
							Select an org member to link login access and auto-fill details,
							or leave as field worker only.
						</DialogDescription>
					</DialogHeader>
					<form className="space-y-4" onSubmit={handleSubmitForm}>
						<div className="space-y-2">
							<Label htmlFor="emp-userid">Link App Login (optional)</Label>
							<Select
								onValueChange={handleSelectMember}
								value={form.userId || "__none__"}
							>
								<SelectTrigger className="w-full" id="emp-userid">
									<SelectValue placeholder="No login (Field worker only)">
										{selectedMemberLabel}
									</SelectValue>
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="__none__">
										No login (Field worker only)
									</SelectItem>
									{memberOptions.map((member) => (
										<SelectItem key={member.userId} value={member.userId}>
											{member.name} ({member.email}) — {member.role}
										</SelectItem>
									))}
								</SelectContent>
							</Select>
							<p className="text-muted-foreground text-xs">
								To link a new login, invite them first from Organizations &
								Invites.
							</p>
						</div>
						<div className="grid gap-4 sm:grid-cols-2">
							<div className="space-y-2">
								<Label htmlFor="emp-name">Full Name</Label>
								<Input
									id="emp-name"
									onChange={(e) => setForm({ ...form, name: e.target.value })}
									placeholder="Ramesh Kumar"
									required
									value={form.name}
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="emp-phone">Phone</Label>
								<Input
									id="emp-phone"
									onChange={(e) => setForm({ ...form, phone: e.target.value })}
									placeholder="+91 98765 43210"
									value={form.phone}
								/>
							</div>
						</div>
						{editing ? null : (
							<div className="grid gap-4 sm:grid-cols-2">
								<div className="space-y-2">
									<Label htmlFor="emp-wh">Initial Warehouse (optional)</Label>
									<Select
										onValueChange={(value) => {
											setForm({
												...form,
												warehouseId:
													!value || value === "__none__" ? "" : value,
											});
										}}
										value={form.warehouseId || "__none__"}
									>
										<SelectTrigger className="w-full" id="emp-wh">
											<SelectValue placeholder="None">
												{selectedInitialWarehouseLabel ?? "None"}
											</SelectValue>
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
									<Label htmlFor="emp-role">Warehouse Role</Label>
									<Select
										onValueChange={(value) => {
											setForm({
												...form,
												role: value === "MANAGER" ? "MANAGER" : "WORKER",
											});
										}}
										value={form.role}
									>
										<SelectTrigger className="w-full" id="emp-role">
											<SelectValue placeholder="Select role">
												{ROLE_LABELS[form.role]}
											</SelectValue>
										</SelectTrigger>
										<SelectContent>
											<SelectItem value="WORKER">Worker</SelectItem>
											<SelectItem value="MANAGER">Manager</SelectItem>
										</SelectContent>
									</Select>
								</div>
							</div>
						)}
						<DialogFooter>
							<Button
								onClick={() => setIsFormOpen(false)}
								type="button"
								variant="outline"
							>
								Cancel
							</Button>
							<Button disabled={isSaving} type="submit">
								{isSaving ? "Saving..." : "Save Employee"}
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>

			<Dialog
				onOpenChange={(open) => {
					if (!open) {
						setAssignTarget(null);
					}
				}}
				open={Boolean(assignTarget)}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Assign {assignTarget?.name} to Warehouse</DialogTitle>
						<DialogDescription>
							Assign or update this employee&apos;s role in a warehouse.
						</DialogDescription>
					</DialogHeader>
					<form className="space-y-4" onSubmit={handleAssign}>
						<div className="space-y-2">
							<Label htmlFor="assign-wh">Warehouse</Label>
							<Select
								onValueChange={(value) => {
									if (value) {
										setAssignWarehouseId(value);
									}
								}}
								value={assignWarehouseId}
							>
								<SelectTrigger className="w-full" id="assign-wh">
									<SelectValue placeholder="Select warehouse">
										{selectedAssignWarehouseLabel}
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
							<Label htmlFor="assign-role">Role</Label>
							<Select
								onValueChange={(value) => {
									setAssignRole(value === "MANAGER" ? "MANAGER" : "WORKER");
								}}
								value={assignRole}
							>
								<SelectTrigger className="w-full" id="assign-role">
									<SelectValue placeholder="Select role">
										{ROLE_LABELS[assignRole]}
									</SelectValue>
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="WORKER">Worker</SelectItem>
									<SelectItem value="MANAGER">Manager</SelectItem>
								</SelectContent>
							</Select>
						</div>
						<DialogFooter>
							<Button
								onClick={() => setAssignTarget(null)}
								type="button"
								variant="outline"
							>
								Cancel
							</Button>
							<Button disabled={assignMutation.isPending} type="submit">
								{assignMutation.isPending ? "Assigning..." : "Assign"}
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>

			<Dialog
				onOpenChange={(open) => {
					if (!open) {
						setTransferTarget(null);
					}
				}}
				open={Boolean(transferTarget)}
			>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Transfer {transferTarget?.name}</DialogTitle>
						<DialogDescription>
							Marks the source assignment inactive (history kept) and activates
							the destination. Blocked only if an open bucket or pending hand
							settlement exists.
						</DialogDescription>
					</DialogHeader>
					<form className="space-y-4" onSubmit={handleTransfer}>
						<div className="space-y-2">
							<Label htmlFor="tr-from">From Warehouse</Label>
							<Select
								onValueChange={(value) => {
									if (value) {
										setFromWarehouseId(value);
									}
								}}
								value={fromWarehouseId}
							>
								<SelectTrigger className="w-full" id="tr-from">
									<SelectValue placeholder="Source warehouse">
										{selectedTransferFromLabel}
									</SelectValue>
								</SelectTrigger>
								<SelectContent>
									{(transferTarget?.activeWarehouses ?? []).map((wh) => (
										<SelectItem key={wh._id} value={wh.warehouseId}>
											{wh.warehouseName} ({wh.warehouseCode})
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>
						<div className="space-y-2">
							<Label htmlFor="tr-to">To Warehouse</Label>
							<Select
								onValueChange={(value) => {
									if (value) {
										setToWarehouseId(value);
									}
								}}
								value={toWarehouseId}
							>
								<SelectTrigger className="w-full" id="tr-to">
									<SelectValue placeholder="Target warehouse">
										{selectedTransferToLabel}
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
						<div className="space-y-2">
							<Label htmlFor="tr-role">Role at New Warehouse</Label>
							<Select
								onValueChange={(value) => {
									setTransferRole(value === "MANAGER" ? "MANAGER" : "WORKER");
								}}
								value={transferRole}
							>
								<SelectTrigger className="w-full" id="tr-role">
									<SelectValue placeholder="Select role">
										{ROLE_LABELS[transferRole]}
									</SelectValue>
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="WORKER">Worker</SelectItem>
									<SelectItem value="MANAGER">Manager</SelectItem>
								</SelectContent>
							</Select>
						</div>
						<DialogFooter>
							<Button
								onClick={() => setTransferTarget(null)}
								type="button"
								variant="outline"
							>
								Cancel
							</Button>
							<Button disabled={transferMutation.isPending} type="submit">
								{transferMutation.isPending ? "Transferring..." : "Transfer"}
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>
		</div>
	);
}
