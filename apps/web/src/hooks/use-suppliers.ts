import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
	CreateSupplierPayload,
	UpdateSupplierPayload,
} from "@/services/supplier.service";
import { supplierService } from "@/services/supplier.service";
import type { ListMasterParams } from "@/services/warehouse.service";

export const supplierQueryKeys = {
	all: ["suppliers"] as const,
	list: (params: ListMasterParams) =>
		[...supplierQueryKeys.all, "list", params] as const,
};

export const useSuppliers = (params: ListMasterParams = {}, enabled = true) =>
	useQuery({
		queryKey: supplierQueryKeys.list(params),
		queryFn: ({ signal }) => supplierService.list(params, signal),
		enabled,
	});

export const useCreateSupplier = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (payload: CreateSupplierPayload) =>
			supplierService.create(payload),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: supplierQueryKeys.all });
		},
	});
};

export const useUpdateSupplier = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({
			id,
			payload,
		}: {
			id: string;
			payload: UpdateSupplierPayload;
		}) => supplierService.update(id, payload),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: supplierQueryKeys.all });
		},
	});
};

export const useDeactivateSupplier = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (id: string) => supplierService.deactivate(id),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: supplierQueryKeys.all });
		},
	});
};
