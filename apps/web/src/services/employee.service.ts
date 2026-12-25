import type { ApiPaginated, ApiSuccess } from "@/lib/api";
import { apiClient } from "@/lib/api";
import type { ListMasterParams } from "./warehouse.service";

export type WarehouseRole = "MANAGER" | "WORKER";
export type StaffTab = "active" | "all" | "past";

export type ActiveWarehouseAssignment = {
	_id: string;
	assignedAt: string;
	role: WarehouseRole;
	warehouseCode: string;
	warehouseId: string;
	warehouseName: string;
};

export type EmployeeRecord = {
	_id: string;
	activeWarehouses?: ActiveWarehouseAssignment[];
	createdAt: string;
	isActive: boolean;
	name: string;
	orgId: string;
	phone?: string | null;
	updatedAt: string;
	userId?: string | null;
};

export type WarehouseStaffRecord = {
	_id: string;
	assignedAt: string;
	employee: EmployeeRecord | null;
	employeeId: string;
	filterLabel: string;
	isActive: boolean;
	orgId: string;
	role: WarehouseRole;
	unassignedAt?: string | null;
	warehouseId: string;
};

export type EmployeeWarehouseHistory = {
	assignments: {
		_id: string;
		assignedAt: string;
		isActive: boolean;
		role: WarehouseRole;
		unassignedAt?: string | null;
	}[];
	buckets: Record<string, unknown>[];
	collections: Record<string, unknown>[];
	employee: EmployeeRecord;
	sales: Record<string, unknown>[];
	settlements: Record<string, unknown>[];
};

export type CreateEmployeePayload = {
	name: string;
	phone?: string;
	role?: WarehouseRole;
	userId?: string | null;
	warehouseId?: string;
};

export type UpdateEmployeePayload = {
	isActive?: boolean;
	name?: string;
	phone?: string;
	userId?: string | null;
};

export type AssignEmployeePayload = {
	role: WarehouseRole;
	warehouseId: string;
};

export type TransferEmployeePayload = {
	fromWarehouseId: string;
	role: WarehouseRole;
	toWarehouseId: string;
};

export const employeeService = {
	list: (params: ListMasterParams = {}, signal?: AbortSignal) =>
		apiClient.get<ApiPaginated<EmployeeRecord>>(
			"/employees",
			{
				search: params.search,
				includeInactive:
					params.includeInactive === undefined
						? undefined
						: String(params.includeInactive),
				page: params.page,
				limit: params.limit,
			},
			signal
		),
	create: (payload: CreateEmployeePayload) =>
		apiClient.post<ApiSuccess<EmployeeRecord>>("/employees", payload),
	update: (id: string, payload: UpdateEmployeePayload) =>
		apiClient.patch<ApiSuccess<EmployeeRecord>>(`/employees/${id}`, payload),
	deactivate: (id: string) =>
		apiClient.delete<ApiSuccess<EmployeeRecord>>(`/employees/${id}`),
	assign: (id: string, payload: AssignEmployeePayload) =>
		apiClient.post<ApiSuccess<WarehouseStaffRecord>>(
			`/employees/${id}/assign`,
			payload
		),
	transfer: (id: string, payload: TransferEmployeePayload) =>
		apiClient.post<ApiSuccess<WarehouseStaffRecord>>(
			`/employees/${id}/transfer`,
			payload
		),
	listWarehouseStaff: (
		warehouseId: string,
		tab: StaffTab = "active",
		signal?: AbortSignal
	) =>
		apiClient.get<ApiSuccess<WarehouseStaffRecord[]>>(
			`/employees/warehouse/${warehouseId}`,
			{ tab },
			signal
		),
	getWarehouseHistory: (
		employeeId: string,
		warehouseId: string,
		signal?: AbortSignal
	) =>
		apiClient.get<ApiSuccess<EmployeeWarehouseHistory>>(
			`/employees/${employeeId}/history/${warehouseId}`,
			undefined,
			signal
		),
};
