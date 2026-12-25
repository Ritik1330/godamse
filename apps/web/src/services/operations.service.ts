import type { ApiPaginated, ApiSuccess } from "@/lib/api";
import { apiClient } from "@/lib/api";
import type {
	EmployeeBucketRecord,
	SaleSharePayload,
} from "@/services/sales.service";
import type { WarehouseRecord } from "@/services/warehouse.service";

export type SettlementStatus = "PENDING" | "PARTIAL" | "SETTLED";
export type CollectionPaymentMode = "CASH" | "WORKER_UPI" | "WAREHOUSE_UPI";
export type DispositionType = "COMPANY_LOSS" | "WORKER_RECOVERY" | "SPLIT";

export type CloseBucketPayload = {
	clientRequestId?: string;
	items: Array<{
		damagedQty: number;
		disposition: DispositionType;
		productId: string;
		recoveryAmountPaise: number;
		returnedQty: number;
		shortQty: number;
	}>;
	note?: string;
};

export type CreateCollectionPayload = {
	amountPaise: number;
	clientRequestId?: string;
	customerId: string;
	employeeId?: string;
	note?: string;
	paymentMode: CollectionPaymentMode;
	warehouseId: string;
};

export type EmployeeSettlementRecord = {
	_id: string;
	cashDuePaise: number;
	cashSubmittedPaise: number;
	companyLossPaise: number;
	creditCollectedCashPaise: number;
	creditCollectedWorkerUpiPaise: number;
	employeeId: string;
	employeeName: string;
	expectedAmountPaise: number;
	note?: string | null;
	orgId: string;
	qtyDamaged: number;
	qtyDispatched: number;
	qtyReturned: number;
	qtyShort: number;
	qtySold: number;
	settledAt?: string | null;
	settlementDate: string;
	shortageAmountPaise: number;
	shortageRecoveryPaise: number;
	status: SettlementStatus;
	utrNote?: string | null;
	warehouse?: WarehouseRecord | null;
	warehouseId: string;
	workerUpiDuePaise: number;
	workerUpiSubmittedPaise: number;
};

export type ExpenseRecord = {
	_id: string;
	amountPaise: number;
	category: string;
	createdAt: string;
	expenseDate: string;
	note?: string | null;
	orgId: string;
	warehouse?: WarehouseRecord | null;
	warehouseId?: string | null;
};

export type OrgDashboardResponse = {
	kpis: {
		billCount: number;
		cgstPaise: number;
		cogsPaise: number;
		companyLossPaise: number;
		expensesPaise: number;
		grossProfitPaise: number;
		marketUdharPaise: number;
		netProfitPaise: number;
		openBucketsCount: number;
		orgWideExpensesPaise: number;
		pendingSettlementsCount: number;
		pendingTransferCount: number;
		pendingTransferDuePaise: number;
		sgstPaise: number;
		stockValuePaise: number;
		taxableRevenuePaise: number;
		totalGstPaise: number;
		totalRevenuePaise: number;
	};
	range: { fromDate?: string; toDate?: string };
	warehouseComparison: Array<{
		billCount: number;
		code: string;
		cogsPaise: number;
		companyLossPaise: number;
		expensesPaise: number;
		grossProfitPaise: number;
		gstPaise: number;
		isActive: boolean;
		marketUdharPaise: number;
		name: string;
		netProfitPaise: number;
		stockValuePaise: number;
		taxableRevenuePaise: number;
		totalRevenuePaise: number;
		warehouseId: string;
	}>;
};

export type WarehouseDashboardResponse = {
	kpis: {
		billCount: number;
		cgstPaise: number;
		cogsPaise: number;
		companyLossPaise: number;
		creditCollectedPaise: number;
		expensesPaise: number;
		grossProfitPaise: number;
		marketUdharPaise: number;
		netProfitPaise: number;
		qtyDamaged: number;
		qtyShort: number;
		qtySold: number;
		sgstPaise: number;
		stockQtyRemaining: number;
		stockValuePaise: number;
		taxableRevenuePaise: number;
		totalRevenuePaise: number;
	};
	openBucketsCount: number;
	pendingSettlements: EmployeeSettlementRecord[];
	range: { fromDate?: string; toDate?: string };
	warehouse: WarehouseRecord;
};

export type EmployeeDashboardResponse = {
	employee: {
		_id: string;
		name: string;
		phone: string | null;
	};
	hideCostAndProfit: boolean;
	marketUdhar: Array<{
		_id: string;
		balancePaise: number;
		customer: {
			_id: string;
			name: string;
			phone?: string | null;
			shopName: string;
		} | null;
		customerId: string;
		warehouseId: string;
	}>;
	openBucket: {
		_id: string;
		bucketDate: string;
		items: Array<{
			packUnit: string;
			productId: string;
			productName: string;
			qtyDispatched: number;
			qtyRemaining: number;
			qtySold: number;
			sku: string;
			subUnit: string | null;
			unitsPerPack: number | null;
		}>;
		warehouseId: string;
	} | null;
	recentBills: Array<{
		_id: string;
		billNo: string;
		billToken: string;
		cogsPaise?: number;
		creditPaise: number;
		customerShopName: string;
		grossProfitPaise?: number;
		saleDate: string;
		share: SaleSharePayload;
		totalAmountPaise: number;
	}>;
	statDate: string;
	today: {
		billCount: number;
		cashPaise: number;
		creditCollectedPaise: number;
		creditPaise: number;
		dueToSubmitPaise: number;
		qtySold: number;
		totalRevenuePaise: number;
		warehouseUpiPaise: number;
		workerUpiPaise: number;
	};
};

export const operationsService = {
	closeBucket: (bucketId: string, payload: CloseBucketPayload) =>
		apiClient.post<ApiSuccess<EmployeeBucketRecord>>(
			`/buckets/${bucketId}/close`,
			payload
		),

	createCollection: (payload: CreateCollectionPayload) =>
		apiClient.post<ApiSuccess<unknown>>("/collections", payload),

	listSettlements: (
		params: {
			employeeId?: string;
			fromDate?: string;
			limit?: number;
			page?: number;
			status?: SettlementStatus;
			toDate?: string;
			warehouseId?: string;
		} = {},
		signal?: AbortSignal
	) =>
		apiClient.get<ApiPaginated<EmployeeSettlementRecord>>(
			"/settlements",
			params,
			signal
		),

	reconcileSettlement: (payload: {
		employeeId: string;
		settlementDate?: string;
		warehouseId: string;
	}) =>
		apiClient.post<ApiSuccess<EmployeeSettlementRecord>>(
			"/settlements/reconcile",
			payload
		),

	submitSettlement: (
		id: string,
		payload: {
			cashSubmittedPaise: number;
			note?: string;
			utrNote?: string;
			workerUpiSubmittedPaise: number;
		}
	) =>
		apiClient.post<ApiSuccess<EmployeeSettlementRecord>>(
			`/settlements/${id}/submit`,
			payload
		),

	listExpenses: (
		params: {
			category?: string;
			fromDate?: string;
			limit?: number;
			page?: number;
			toDate?: string;
			warehouseId?: string;
		} = {},
		signal?: AbortSignal
	) => apiClient.get<ApiPaginated<ExpenseRecord>>("/expenses", params, signal),

	createExpense: (payload: {
		amountPaise: number;
		category: string;
		expenseDate?: string;
		note?: string;
		warehouseId?: string;
	}) => apiClient.post<ApiSuccess<ExpenseRecord>>("/expenses", payload),

	deleteExpense: (id: string) =>
		apiClient.delete<ApiSuccess<ExpenseRecord>>(`/expenses/${id}`),

	getOrgDashboard: (
		params: { fromDate?: string; toDate?: string } = {},
		signal?: AbortSignal
	) =>
		apiClient.get<ApiSuccess<OrgDashboardResponse>>(
			"/dashboards/org",
			params,
			signal
		),

	getWarehouseDashboard: (
		warehouseId: string,
		params: { fromDate?: string; toDate?: string } = {},
		signal?: AbortSignal
	) =>
		apiClient.get<ApiSuccess<WarehouseDashboardResponse>>(
			`/dashboards/warehouse/${warehouseId}`,
			params,
			signal
		),

	getEmployeeDashboard: (
		params: { employeeId?: string; statDate?: string } = {},
		signal?: AbortSignal
	) =>
		apiClient.get<ApiSuccess<EmployeeDashboardResponse>>(
			"/dashboards/employee",
			params,
			signal
		),
};
