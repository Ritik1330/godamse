import type { ApiPaginated, ApiSuccess } from "@/lib/api";
import { apiClient } from "@/lib/api";
import type { WarehouseRecord } from "@/services/warehouse.service";

export type TransferPaymentStatus = "PENDING" | "PARTIAL" | "PAID";
export type TransferPaymentMode =
	| "CASH"
	| "BANK_TRANSFER"
	| "UPI"
	| "ADJUSTMENT";

export type TransferBatchAllocation = {
	purchasedAt: string;
	qty: number;
	sourceBatchId: string;
	targetBatchId: string;
	unitCostPaise: number;
};

export type TransferItemRecord = {
	batchAllocations: TransferBatchAllocation[];
	packUnit: string;
	productId: string;
	productName: string;
	qty: number;
	sku: string;
	subUnit?: string | null;
	totalCostPaise: number;
	unitsPerPack?: number | null;
};

export type TransferPaymentEntry = {
	_id: string;
	amountPaise: number;
	clientRequestId?: string | null;
	mode: TransferPaymentMode;
	note?: string | null;
	paidAt: string;
	recordedBy: string;
};

export type WarehouseTransferRecord = {
	_id: string;
	clientRequestId?: string | null;
	createdAt: string;
	createdBy: string;
	fromWarehouse?: WarehouseRecord | null;
	fromWarehouseId: string;
	items: TransferItemRecord[];
	note?: string | null;
	orgId: string;
	paidAmountPaise: number;
	paymentHistory: TransferPaymentEntry[];
	paymentMode?: TransferPaymentMode | null;
	paymentNote?: string | null;
	paymentStatus: TransferPaymentStatus;
	settledAt?: string | null;
	toWarehouse?: WarehouseRecord | null;
	toWarehouseId: string;
	transferAmountPaise: number;
	transferDate: string;
	transferredAt: string;
};

export type TransferDuesSummary = {
	pendingAmountPaise: number;
	pendingCount: number;
	totalTransferAmountPaise: number;
};

export type ListTransfersParams = {
	fromDate?: string;
	fromWarehouseId?: string;
	limit?: number;
	page?: number;
	paymentStatus?: TransferPaymentStatus;
	toDate?: string;
	toWarehouseId?: string;
};

export type CreateTransferPayload = {
	clientRequestId?: string;
	fromWarehouseId: string;
	initialPaidAmountPaise?: number;
	items: Array<{
		productId: string;
		qty: number;
	}>;
	note?: string;
	paymentMode?: TransferPaymentMode;
	paymentNote?: string;
	toWarehouseId: string;
	transferredAt?: string;
};

export type RecordTransferPaymentPayload = {
	amountPaise: number;
	clientRequestId?: string;
	mode: TransferPaymentMode;
	note?: string;
};

export const transferService = {
	list: (params: ListTransfersParams = {}, signal?: AbortSignal) =>
		apiClient.get<ApiPaginated<WarehouseTransferRecord>>(
			"/transfers",
			params,
			signal
		),

	summary: (signal?: AbortSignal) =>
		apiClient.get<ApiSuccess<TransferDuesSummary>>(
			"/transfers/summary",
			undefined,
			signal
		),

	getById: (id: string, signal?: AbortSignal) =>
		apiClient.get<ApiSuccess<WarehouseTransferRecord>>(
			`/transfers/${id}`,
			undefined,
			signal
		),

	create: (payload: CreateTransferPayload) =>
		apiClient.post<ApiSuccess<WarehouseTransferRecord>>("/transfers", payload),

	recordPayment: (id: string, payload: RecordTransferPaymentPayload) =>
		apiClient.post<ApiSuccess<WarehouseTransferRecord>>(
			`/transfers/${id}/payments`,
			payload
		),
};
