import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { customerQueryKeys } from "@/hooks/use-customers";
import { inventoryQueryKeys } from "@/hooks/use-inventory";
import { salesQueryKeys } from "@/hooks/use-sales";
import type {
	CloseBucketPayload,
	CreateCollectionPayload,
	SettlementStatus,
} from "@/services/operations.service";
import { operationsService } from "@/services/operations.service";

export const operationsQueryKeys = {
	all: ["operations"] as const,
	settlements: (params: Record<string, unknown>) =>
		[...operationsQueryKeys.all, "settlements", params] as const,
	expenses: (params: Record<string, unknown>) =>
		[...operationsQueryKeys.all, "expenses", params] as const,
	orgDashboard: (params: Record<string, unknown>) =>
		[...operationsQueryKeys.all, "org-dashboard", params] as const,
	warehouseDashboard: (warehouseId: string, params: Record<string, unknown>) =>
		[
			...operationsQueryKeys.all,
			"warehouse-dashboard",
			warehouseId,
			params,
		] as const,
	employeeDashboard: (params: Record<string, unknown>) =>
		[...operationsQueryKeys.all, "employee-dashboard", params] as const,
};

export const useCloseBucket = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({
			bucketId,
			payload,
		}: {
			bucketId: string;
			payload: CloseBucketPayload;
		}) => operationsService.closeBucket(bucketId, payload),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: salesQueryKeys.all });
			queryClient.invalidateQueries({ queryKey: inventoryQueryKeys.all });
			queryClient.invalidateQueries({ queryKey: operationsQueryKeys.all });
		},
	});
};

export const useCreateCollection = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (payload: CreateCollectionPayload) =>
			operationsService.createCollection(payload),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: customerQueryKeys.all });
			queryClient.invalidateQueries({ queryKey: operationsQueryKeys.all });
		},
	});
};

export const useSettlements = (
	params: {
		employeeId?: string;
		fromDate?: string;
		limit?: number;
		page?: number;
		status?: SettlementStatus;
		toDate?: string;
		warehouseId?: string;
	} = {},
	enabled = true
) =>
	useQuery({
		queryKey: operationsQueryKeys.settlements(params),
		queryFn: ({ signal }) => operationsService.listSettlements(params, signal),
		enabled,
	});

export const useReconcileSettlement = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (payload: {
			employeeId: string;
			settlementDate?: string;
			warehouseId: string;
		}) => operationsService.reconcileSettlement(payload),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: operationsQueryKeys.all });
		},
	});
};

export const useSubmitSettlement = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({
			id,
			payload,
		}: {
			id: string;
			payload: {
				cashSubmittedPaise: number;
				note?: string;
				utrNote?: string;
				workerUpiSubmittedPaise: number;
			};
		}) => operationsService.submitSettlement(id, payload),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: operationsQueryKeys.all });
		},
	});
};

export const useExpenses = (
	params: {
		category?: string;
		fromDate?: string;
		limit?: number;
		page?: number;
		toDate?: string;
		warehouseId?: string;
	} = {},
	enabled = true
) =>
	useQuery({
		queryKey: operationsQueryKeys.expenses(params),
		queryFn: ({ signal }) => operationsService.listExpenses(params, signal),
		enabled,
	});

export const useCreateExpense = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (payload: {
			amountPaise: number;
			category: string;
			expenseDate?: string;
			note?: string;
			warehouseId?: string;
		}) => operationsService.createExpense(payload),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: operationsQueryKeys.all });
		},
	});
};

export const useDeleteExpense = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (id: string) => operationsService.deleteExpense(id),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: operationsQueryKeys.all });
		},
	});
};

export const useOrgDashboard = (
	params: { fromDate?: string; toDate?: string } = {}
) =>
	useQuery({
		queryKey: operationsQueryKeys.orgDashboard(params),
		queryFn: ({ signal }) => operationsService.getOrgDashboard(params, signal),
	});

export const useWarehouseDashboard = (
	warehouseId: string,
	params: { fromDate?: string; toDate?: string } = {}
) =>
	useQuery({
		queryKey: operationsQueryKeys.warehouseDashboard(warehouseId, params),
		queryFn: ({ signal }) =>
			operationsService.getWarehouseDashboard(warehouseId, params, signal),
		enabled: Boolean(warehouseId),
	});

export const useEmployeeDashboard = (
	params: { employeeId?: string; statDate?: string } = {}
) =>
	useQuery({
		queryKey: operationsQueryKeys.employeeDashboard(params),
		queryFn: ({ signal }) =>
			operationsService.getEmployeeDashboard(params, signal),
		retry: false,
	});
