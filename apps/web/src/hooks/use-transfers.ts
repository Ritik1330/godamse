import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { inventoryQueryKeys } from "@/hooks/use-inventory";
import type {
	CreateTransferPayload,
	ListTransfersParams,
	RecordTransferPaymentPayload,
} from "@/services/transfer.service";
import { transferService } from "@/services/transfer.service";

export const transferQueryKeys = {
	all: ["transfers"] as const,
	list: (params: ListTransfersParams) =>
		[...transferQueryKeys.all, "list", params] as const,
	summary: () => [...transferQueryKeys.all, "summary"] as const,
	detail: (id: string) => [...transferQueryKeys.all, "detail", id] as const,
};

export const useTransfers = (
	params: ListTransfersParams = {},
	enabled = true
) =>
	useQuery({
		queryKey: transferQueryKeys.list(params),
		queryFn: ({ signal }) => transferService.list(params, signal),
		enabled,
	});

export const useTransferSummary = (enabled = true) =>
	useQuery({
		queryKey: transferQueryKeys.summary(),
		queryFn: ({ signal }) => transferService.summary(signal),
		enabled,
	});

export const useTransferDetail = (id: string, enabled = true) =>
	useQuery({
		queryKey: transferQueryKeys.detail(id),
		queryFn: ({ signal }) => transferService.getById(id, signal),
		enabled: Boolean(id) && enabled,
	});

export const useCreateTransfer = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (payload: CreateTransferPayload) =>
			transferService.create(payload),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: transferQueryKeys.all });
			queryClient.invalidateQueries({ queryKey: inventoryQueryKeys.all });
		},
	});
};

export const useRecordTransferPayment = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({
			id,
			payload,
		}: {
			id: string;
			payload: RecordTransferPaymentPayload;
		}) => transferService.recordPayment(id, payload),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: transferQueryKeys.all });
		},
	});
};
