import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
	CreatePurchasePayload,
	ListPurchasesParams,
	ListStockBatchesParams,
	ListStockLedgersParams,
	ListWarehouseStockParams,
} from "@/services/inventory.service";
import { inventoryService } from "@/services/inventory.service";

export const inventoryQueryKeys = {
	all: ["inventory"] as const,
	purchases: (params: ListPurchasesParams) =>
		[...inventoryQueryKeys.all, "purchases", params] as const,
	purchaseDetail: (id: string) =>
		[...inventoryQueryKeys.all, "purchase", id] as const,
	warehouseStock: (warehouseId: string, params: ListWarehouseStockParams) =>
		[...inventoryQueryKeys.all, "stock", warehouseId, params] as const,
	batches: (params: ListStockBatchesParams) =>
		[...inventoryQueryKeys.all, "batches", params] as const,
	ledgers: (params: ListStockLedgersParams) =>
		[...inventoryQueryKeys.all, "ledgers", params] as const,
	fifoPreview: (params: {
		productId: string;
		qty: number;
		warehouseId: string;
	}) => [...inventoryQueryKeys.all, "fifo-preview", params] as const,
};

export const usePurchases = (
	params: ListPurchasesParams = {},
	enabled = true
) =>
	useQuery({
		queryKey: inventoryQueryKeys.purchases(params),
		queryFn: ({ signal }) => inventoryService.listPurchases(params, signal),
		enabled,
	});

export const usePurchaseDetail = (id: string, enabled = true) =>
	useQuery({
		queryKey: inventoryQueryKeys.purchaseDetail(id),
		queryFn: ({ signal }) => inventoryService.getPurchase(id, signal),
		enabled: Boolean(id) && enabled,
	});

export const useCreatePurchase = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (payload: CreatePurchasePayload) =>
			inventoryService.createPurchase(payload),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: inventoryQueryKeys.all });
		},
	});
};

export const useWarehouseStock = (
	warehouseId: string,
	params: ListWarehouseStockParams = {},
	enabled = true
) =>
	useQuery({
		queryKey: inventoryQueryKeys.warehouseStock(warehouseId, params),
		queryFn: ({ signal }) =>
			inventoryService.getWarehouseStock(warehouseId, params, signal),
		enabled: Boolean(warehouseId) && enabled,
	});

export const useStockBatches = (
	params: ListStockBatchesParams = {},
	enabled = true
) =>
	useQuery({
		queryKey: inventoryQueryKeys.batches(params),
		queryFn: ({ signal }) => inventoryService.listBatches(params, signal),
		enabled,
	});

export const useStockLedgers = (
	params: ListStockLedgersParams = {},
	enabled = true
) =>
	useQuery({
		queryKey: inventoryQueryKeys.ledgers(params),
		queryFn: ({ signal }) => inventoryService.listLedgers(params, signal),
		enabled,
	});

export const useFifoPreview = (
	params: { productId: string; qty: number; warehouseId: string },
	enabled = true
) =>
	useQuery({
		queryKey: inventoryQueryKeys.fifoPreview(params),
		queryFn: ({ signal }) => inventoryService.previewFifo(params, signal),
		enabled:
			enabled &&
			Boolean(params.warehouseId) &&
			Boolean(params.productId) &&
			params.qty > 0,
	});
