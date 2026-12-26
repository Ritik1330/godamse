import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
	CreateCustomerPayload,
	ListBalancesParams,
	UpdateCustomerPayload,
} from "@/services/customer.service";
import { customerService } from "@/services/customer.service";
import type { ListMasterParams } from "@/services/warehouse.service";

export const customerQueryKeys = {
	all: ["customers"] as const,
	list: (params: ListMasterParams) =>
		[...customerQueryKeys.all, "list", params] as const,
	balances: (params: ListBalancesParams) =>
		[...customerQueryKeys.all, "balances", params] as const,
	ledger: (customerId: string, warehouseId?: string) =>
		[...customerQueryKeys.all, "ledger", customerId, warehouseId] as const,
};

export const useCustomers = (params: ListMasterParams = {}, enabled = true) =>
	useQuery({
		queryKey: customerQueryKeys.list(params),
		queryFn: ({ signal }) => customerService.list(params, signal),
		enabled,
	});

export const useCustomerBalances = (
	params: ListBalancesParams,
	enabled = true
) =>
	useQuery({
		queryKey: customerQueryKeys.balances(params),
		queryFn: ({ signal }) => customerService.listBalances(params, signal),
		enabled: enabled && Boolean(params.warehouseId),
	});

export const useCustomerLedger = (
	customerId: string,
	warehouseId?: string,
	enabled = true
) =>
	useQuery({
		queryKey: customerQueryKeys.ledger(customerId, warehouseId),
		queryFn: ({ signal }) =>
			customerService.getLedger(customerId, warehouseId, signal),
		enabled: Boolean(customerId) && enabled,
	});

export const useCreateCustomer = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (payload: CreateCustomerPayload) =>
			customerService.create(payload),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: customerQueryKeys.all });
		},
	});
};

export const useUpdateCustomer = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({
			id,
			payload,
		}: {
			id: string;
			payload: UpdateCustomerPayload;
		}) => customerService.update(id, payload),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: customerQueryKeys.all });
		},
	});
};

export const useDeactivateCustomer = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (id: string) => customerService.deactivate(id),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: customerQueryKeys.all });
		},
	});
};

export const useAssignCustomerEmployee = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({
			customerId,
			warehouseId,
			assignedEmployeeId,
		}: {
			assignedEmployeeId: string | null;
			customerId: string;
			warehouseId: string;
		}) =>
			customerService.assignEmployee(customerId, {
				warehouseId,
				assignedEmployeeId,
			}),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: customerQueryKeys.all });
		},
	});
};
