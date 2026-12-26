import type { ApiPaginated, ApiSuccess } from "@/lib/api";
import { apiClient } from "@/lib/api";
import type { ListMasterParams } from "./warehouse.service";

export type CustomerRecord = {
	_id: string;
	address?: string | null;
	createdAt: string;
	gstin?: string | null;
	isActive: boolean;
	name: string;
	orgId: string;
	phone?: string | null;
	shopName: string;
	updatedAt: string;
};

export type CustomerBalanceRecord = {
	_id: string;
	assignedEmployeeId: string | null;
	balancePaise: number;
	createdAt: string;
	customer: CustomerRecord | null;
	customerId: string;
	orgId: string;
	updatedAt: string;
	warehouseId: string;
};

export type CreateCustomerPayload = {
	address?: string;
	assignedEmployeeId?: string | null;
	gstin?: string;
	name: string;
	phone?: string;
	shopName: string;
	warehouseId?: string;
};

export type UpdateCustomerPayload = Partial<CreateCustomerPayload> & {
	isActive?: boolean;
};

export type ListBalancesParams = {
	assignedEmployeeId?: string;
	limit?: number;
	onlyDue?: boolean;
	page?: number;
	warehouseId: string;
};

export type CustomerLedgerEntry = {
	_id: string;
	amountPaise: number;
	balanceAfterPaise: number;
	createdAt: string;
	note?: string | null;
	paymentMode?: string | null;
	type: "CREDIT_SALE" | "CREDIT_COLLECTION" | "ADJUSTMENT";
	warehouseId: string;
};

export type CustomerLedgerResponse = {
	customer: CustomerRecord;
	entries: CustomerLedgerEntry[];
	totalDuePaise: number;
	whatsappUrl: string;
};

export const customerService = {
	list: (params: ListMasterParams = {}, signal?: AbortSignal) =>
		apiClient.get<ApiPaginated<CustomerRecord>>(
			"/customers",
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
	create: (payload: CreateCustomerPayload) =>
		apiClient.post<ApiSuccess<CustomerRecord>>("/customers", payload),
	update: (id: string, payload: UpdateCustomerPayload) =>
		apiClient.patch<ApiSuccess<CustomerRecord>>(`/customers/${id}`, payload),
	deactivate: (id: string) =>
		apiClient.delete<ApiSuccess<CustomerRecord>>(`/customers/${id}`),
	listBalances: (params: ListBalancesParams, signal?: AbortSignal) =>
		apiClient.get<ApiPaginated<CustomerBalanceRecord>>(
			"/customers/balances",
			{
				warehouseId: params.warehouseId,
				assignedEmployeeId: params.assignedEmployeeId,
				onlyDue:
					params.onlyDue === undefined ? undefined : String(params.onlyDue),
				page: params.page,
				limit: params.limit,
			},
			signal
		),
	assignEmployee: (
		customerId: string,
		payload: { assignedEmployeeId: string | null; warehouseId: string }
	) =>
		apiClient.patch<ApiSuccess<CustomerBalanceRecord>>(
			`/customers/${customerId}/assign-employee`,
			payload
		),
	getLedger: (customerId: string, warehouseId?: string, signal?: AbortSignal) =>
		apiClient.get<ApiSuccess<CustomerLedgerResponse>>(
			`/customers/${customerId}/ledger`,
			{ warehouseId },
			signal
		),
};
