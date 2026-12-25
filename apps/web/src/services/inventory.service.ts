import type { ApiPaginated, ApiSuccess } from "@/lib/api";
import { apiClient } from "@/lib/api";
import type { ProductRecord } from "@/services/product.service";
import type { SupplierRecord } from "@/services/supplier.service";
import type { WarehouseRecord } from "@/services/warehouse.service";

export type StockBatchSourceType = "PURCHASE" | "TRANSFER_IN";

export type StockLedgerType =
	| "PURCHASE"
	| "TRANSFER_OUT"
	| "TRANSFER_IN"
	| "DISPATCH"
	| "RETURN"
	| "DAMAGE_LOSS"
	| "SHORTAGE_WORKER";

export type StockBatchRecord = {
	_id: string;
	orgId: string;
	product?: ProductRecord | null;
	productId: string;
	purchaseId?: string | null;
	purchasedAt: string;
	qtyReceived: number;
	qtyRemaining: number;
	sourceBatchId?: string | null;
	sourceTransferId?: string | null;
	sourceType: StockBatchSourceType;
	supplier?: SupplierRecord | null;
	supplierId?: string | null;
	unitCostPaise: number;
	warehouse?: WarehouseRecord | null;
	warehouseId: string;
};

export type PurchaseRecord = {
	_id: string;
	batches?: StockBatchRecord[];
	clientRequestId?: string | null;
	createdAt: string;
	createdBy: string;
	itemCount: number;
	note?: string | null;
	orgId: string;
	purchaseDate: string;
	purchasedAt: string;
	supplier?: SupplierRecord | null;
	supplierId: string;
	supplierInvoiceNo?: string | null;
	totalCostPaise: number;
	warehouse?: WarehouseRecord | null;
	warehouseId: string;
};

export type StockLedgerRecord = {
	_id: string;
	batchId: string;
	batchQtyAfter: number;
	clientRequestId?: string | null;
	createdAt: string;
	createdBy: string;
	note?: string | null;
	orgId: string;
	product?: ProductRecord | null;
	productId: string;
	qtyChange: number;
	refId: string;
	refType: string;
	type: StockLedgerType;
	unitCostPaise: number;
	warehouse?: WarehouseRecord | null;
	warehouseId: string;
};

export type WarehouseStockItem = {
	batchCount: number;
	maxUnitCostPaise: number;
	minUnitCostPaise: number;
	oldestBatchAt: string | null;
	product: ProductRecord;
	productId: string;
	qtyRemaining: number;
	stockValuePaise: number;
	weightedAvgCostPaise: number;
};

export type WarehouseStockResponse = {
	items: WarehouseStockItem[];
	summary: {
		skuCount: number;
		totalQtyRemaining: number;
		totalStockValuePaise: number;
	};
	warehouse: WarehouseRecord;
};

export type FifoPreviewResponse = {
	allocations: Array<{
		batchId: string;
		purchasedAt: string;
		qty: number;
		unitCostPaise: number;
	}>;
	estimatedCostPaise: number;
	fulfilledQty: number;
	requestedQty: number;
	shortQty: number;
	totalAvailableQty: number;
};

export type CreatePurchasePayload = {
	clientRequestId?: string;
	items: Array<{
		productId: string;
		qtyReceived: number;
		unitCostPaise: number;
	}>;
	note?: string;
	purchasedAt?: string;
	supplierId: string;
	supplierInvoiceNo?: string;
	warehouseId: string;
};

export type ListPurchasesParams = {
	fromDate?: string;
	limit?: number;
	page?: number;
	supplierId?: string;
	toDate?: string;
	warehouseId?: string;
};

export type ListStockBatchesParams = {
	limit?: number;
	onlyAvailable?: boolean;
	page?: number;
	productId?: string;
	warehouseId?: string;
};

export type ListStockLedgersParams = {
	batchId?: string;
	limit?: number;
	page?: number;
	productId?: string;
	type?: StockLedgerType;
	warehouseId?: string;
};

export type ListWarehouseStockParams = {
	includeOutOfStock?: boolean;
	search?: string;
};

export const inventoryService = {
	listPurchases: (params: ListPurchasesParams = {}, signal?: AbortSignal) =>
		apiClient.get<ApiPaginated<PurchaseRecord>>("/purchases", params, signal),

	getPurchase: (id: string, signal?: AbortSignal) =>
		apiClient.get<ApiSuccess<PurchaseRecord>>(
			`/purchases/${id}`,
			undefined,
			signal
		),

	createPurchase: (payload: CreatePurchasePayload) =>
		apiClient.post<ApiSuccess<PurchaseRecord>>("/purchases", payload),

	getWarehouseStock: (
		warehouseId: string,
		params: ListWarehouseStockParams = {},
		signal?: AbortSignal
	) =>
		apiClient.get<ApiSuccess<WarehouseStockResponse>>(
			`/inventory/warehouse/${warehouseId}/stock`,
			{
				search: params.search,
				includeOutOfStock:
					params.includeOutOfStock === undefined
						? undefined
						: String(params.includeOutOfStock),
			},
			signal
		),

	listBatches: (params: ListStockBatchesParams = {}, signal?: AbortSignal) =>
		apiClient.get<ApiPaginated<StockBatchRecord>>(
			"/inventory/batches",
			{
				warehouseId: params.warehouseId,
				productId: params.productId,
				onlyAvailable:
					params.onlyAvailable === undefined
						? undefined
						: String(params.onlyAvailable),
				page: params.page,
				limit: params.limit,
			},
			signal
		),

	listLedgers: (params: ListStockLedgersParams = {}, signal?: AbortSignal) =>
		apiClient.get<ApiPaginated<StockLedgerRecord>>(
			"/inventory/ledgers",
			params,
			signal
		),

	previewFifo: (
		params: { productId: string; qty: number; warehouseId: string },
		signal?: AbortSignal
	) =>
		apiClient.get<ApiSuccess<FifoPreviewResponse>>(
			"/inventory/fifo-preview",
			params,
			signal
		),
};
