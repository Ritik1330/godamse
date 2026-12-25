import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import type {
	AssignEmployeePayload,
	CreateEmployeePayload,
	StaffTab,
	TransferEmployeePayload,
	UpdateEmployeePayload,
} from "@/services/employee.service";
import { employeeService } from "@/services/employee.service";
import type { ListMasterParams } from "@/services/warehouse.service";

export const employeeQueryKeys = {
	all: ["employees"] as const,
	list: (params: ListMasterParams) =>
		[...employeeQueryKeys.all, "list", params] as const,
	warehouseStaff: (warehouseId: string, tab: StaffTab) =>
		[...employeeQueryKeys.all, "warehouse", warehouseId, tab] as const,
	history: (employeeId: string, warehouseId: string) =>
		[...employeeQueryKeys.all, "history", employeeId, warehouseId] as const,
};

export const useEmployees = (params: ListMasterParams = {}, enabled = true) =>
	useQuery({
		queryKey: employeeQueryKeys.list(params),
		queryFn: ({ signal }) => employeeService.list(params, signal),
		enabled,
	});

export const useWarehouseStaff = (
	warehouseId: string,
	tab: StaffTab = "active",
	enabled = true
) =>
	useQuery({
		queryKey: employeeQueryKeys.warehouseStaff(warehouseId, tab),
		queryFn: ({ signal }) =>
			employeeService.listWarehouseStaff(warehouseId, tab, signal),
		enabled: enabled && Boolean(warehouseId),
	});

export const useEmployeeWarehouseHistory = (
	employeeId: string,
	warehouseId: string,
	enabled = true
) =>
	useQuery({
		queryKey: employeeQueryKeys.history(employeeId, warehouseId),
		queryFn: ({ signal }) =>
			employeeService.getWarehouseHistory(employeeId, warehouseId, signal),
		enabled: enabled && Boolean(employeeId) && Boolean(warehouseId),
	});

export const useCreateEmployee = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (payload: CreateEmployeePayload) =>
			employeeService.create(payload),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: employeeQueryKeys.all });
		},
	});
};

export const useUpdateEmployee = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({
			id,
			payload,
		}: {
			id: string;
			payload: UpdateEmployeePayload;
		}) => employeeService.update(id, payload),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: employeeQueryKeys.all });
		},
	});
};

export const useDeactivateEmployee = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: (id: string) => employeeService.deactivate(id),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: employeeQueryKeys.all });
		},
	});
};

export const useAssignEmployee = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({
			id,
			payload,
		}: {
			id: string;
			payload: AssignEmployeePayload;
		}) => employeeService.assign(id, payload),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: employeeQueryKeys.all });
		},
	});
};

export const useTransferEmployee = () => {
	const queryClient = useQueryClient();
	return useMutation({
		mutationFn: ({
			id,
			payload,
		}: {
			id: string;
			payload: TransferEmployeePayload;
		}) => employeeService.transfer(id, payload),
		onSuccess: () => {
			queryClient.invalidateQueries({ queryKey: employeeQueryKeys.all });
		},
	});
};
