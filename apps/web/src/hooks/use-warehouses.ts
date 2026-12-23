import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
	CreateWarehousePayload,
	ListMasterParams,
	UpdateWarehousePayload,
} from "@/services/warehouse.service";
import { warehouseService } from "@/services/warehouse.service";

export const warehouseQueryKeys = {
	all: ["warehouses"] as const,
	list: (params: ListMasterParams) =>
		[...warehouseQueryKeys.all, "list", params] as const,
};

export const useWarehouses = (params: ListMasterParams = {}, enabled = true) =>
	useQuery({
		queryKey: warehouseQueryKeys.list(params),
		queryFn: ({ signal }) => warehouseService.list(params, signal),
		enabled,
	});

export const useCreateWarehouse = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (payload: CreateWarehousePayload) =>
			warehouseService.create(payload),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: warehouseQueryKeys.all });
		},
	});
};

export const useUpdateWarehouse = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({
			id,
			payload,
		}: {
			id: string;
			payload: UpdateWarehousePayload;
		}) => warehouseService.update(id, payload),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: warehouseQueryKeys.all });
		},
	});
};

export const useDeactivateWarehouse = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (id: string) => warehouseService.deactivate(id),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: warehouseQueryKeys.all });
		},
	});
};
