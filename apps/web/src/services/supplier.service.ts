import type { ApiPaginated, ApiSuccess } from "@/lib/api";
import { apiClient } from "@/lib/api";
import type { ListMasterParams } from "./warehouse.service";

export type SupplierRecord = {
	_id: string;
	address?: string | null;
	createdAt: string;
	gstin?: string | null;
	isActive: boolean;
	name: string;
	orgId: string;
	phone?: string | null;
	updatedAt: string;
};

export type CreateSupplierPayload = {
	address?: string;
	gstin?: string;
	name: string;
	phone?: string;
};

export type UpdateSupplierPayload = Partial<CreateSupplierPayload> & {
	isActive?: boolean;
};

export const supplierService = {
	list: (params: ListMasterParams = {}, signal?: AbortSignal) =>
		apiClient.get<ApiPaginated<SupplierRecord>>(
			"/suppliers",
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
	create: (payload: CreateSupplierPayload) =>
		apiClient.post<ApiSuccess<SupplierRecord>>("/suppliers", payload),
	update: (id: string, payload: UpdateSupplierPayload) =>
		apiClient.patch<ApiSuccess<SupplierRecord>>(`/suppliers/${id}`, payload),
	deactivate: (id: string) =>
		apiClient.delete<ApiSuccess<SupplierRecord>>(`/suppliers/${id}`),
};
