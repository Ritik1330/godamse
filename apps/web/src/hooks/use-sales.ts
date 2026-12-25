import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { customerQueryKeys } from "@/hooks/use-customers";
import { inventoryQueryKeys } from "@/hooks/use-inventory";
import type {
	CreateSalePayload,
	DispatchBucketPayload,
	ListBucketsParams,
	ListSalesParams,
} from "@/services/sales.service";
import { salesService } from "@/services/sales.service";

export const salesQueryKeys = {
	all: ["sales"] as const,
	buckets: (params: ListBucketsParams) =>
		[...salesQueryKeys.all, "buckets", params] as const,
	list: (params: ListSalesParams) =>
		[...salesQueryKeys.all, "list", params] as const,
	detail: (id: string) => [...salesQueryKeys.all, "detail", id] as const,
	publicInvoice: (billToken: string) =>
		[...salesQueryKeys.all, "invoice", billToken] as const,
};

export const useBuckets = (params: ListBucketsParams = {}, enabled = true) =>
	useQuery({
		queryKey: salesQueryKeys.buckets(params),
		queryFn: ({ signal }) => salesService.listBuckets(params, signal),
		enabled,
	});

export const useDispatchBucket = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (payload: DispatchBucketPayload) =>
			salesService.dispatchBucket(payload),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: salesQueryKeys.all });
			queryClient.invalidateQueries({ queryKey: inventoryQueryKeys.all });
		},
	});
};

export const useSales = (params: ListSalesParams = {}, enabled = true) =>
	useQuery({
		queryKey: salesQueryKeys.list(params),
		queryFn: ({ signal }) => salesService.listSales(params, signal),
		enabled,
	});

export const useSaleDetail = (id: string, enabled = true) =>
	useQuery({
		queryKey: salesQueryKeys.detail(id),
		queryFn: ({ signal }) => salesService.getSaleById(id, signal),
		enabled: Boolean(id) && enabled,
	});

export const useCreateSale = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (payload: CreateSalePayload) =>
			salesService.createSale(payload),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: salesQueryKeys.all });
			queryClient.invalidateQueries({ queryKey: customerQueryKeys.all });
		},
	});
};

export const usePublicInvoice = (billToken: string) =>
	useQuery({
		queryKey: salesQueryKeys.publicInvoice(billToken),
		queryFn: ({ signal }) => salesService.getPublicInvoice(billToken, signal),
		enabled: Boolean(billToken),
	});
