import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
	CreateProductPayload,
	UpdateProductPayload,
} from "@/services/product.service";
import { productService } from "@/services/product.service";
import type { ListMasterParams } from "@/services/warehouse.service";

export const productQueryKeys = {
	all: ["products"] as const,
	list: (params: ListMasterParams) =>
		[...productQueryKeys.all, "list", params] as const,
};

export const useProducts = (params: ListMasterParams = {}, enabled = true) =>
	useQuery({
		queryKey: productQueryKeys.list(params),
		queryFn: ({ signal }) => productService.list(params, signal),
		enabled,
	});

export const useCreateProduct = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (payload: CreateProductPayload) =>
			productService.create(payload),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: productQueryKeys.all });
		},
	});
};

export const useUpdateProduct = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({
			id,
			payload,
		}: {
			id: string;
			payload: UpdateProductPayload;
		}) => productService.update(id, payload),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: productQueryKeys.all });
		},
	});
};

export const useDeactivateProduct = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (id: string) => productService.deactivate(id),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: productQueryKeys.all });
		},
	});
};
