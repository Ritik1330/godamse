import { STOCK_LEDGER_TYPES } from "@godamse/db/models/stock-ledger.model";
import { isValidDateKey } from "@godamse/utils";
import { z } from "zod";

const booleanParamSchema = z
	.enum(["true", "false"])
	.optional()
	.transform((value) => value === "true");

const defaultTrueBooleanParamSchema = z
	.enum(["true", "false"])
	.optional()
	.transform((value) => value !== "false");

const dateKeySchema = z
	.string()
	.refine(isValidDateKey, "Date must be in YYYY-MM-DD format");

export const purchaseItemSchema = z.object({
	productId: z.string().trim().min(1, "Product is required"),
	qtyReceived: z.coerce
		.number()
		.int("Quantity must be a whole number")
		.positive("Quantity must be greater than 0"),
	unitCostPaise: z.coerce
		.number()
		.int("Unit cost must be in integer paise")
		.min(0, "Unit cost cannot be negative"),
});

export const createPurchaseSchema = z.object({
	warehouseId: z.string().trim().min(1, "Warehouse is required"),
	supplierId: z.string().trim().min(1, "Supplier is required"),
	supplierInvoiceNo: z.string().trim().max(80).optional(),
	purchasedAt: z
		.string()
		.trim()
		.min(1)
		.refine(
			(value) => !Number.isNaN(Date.parse(value)),
			"Invalid purchase date"
		)
		.optional(),
	note: z.string().trim().max(500).optional(),
	clientRequestId: z.string().trim().min(1).max(100).optional(),
	items: z.array(purchaseItemSchema).min(1, "Add at least one product line"),
});

export const listPurchasesQuerySchema = z.object({
	warehouseId: z.string().trim().optional(),
	supplierId: z.string().trim().optional(),
	fromDate: dateKeySchema.optional(),
	toDate: dateKeySchema.optional(),
	page: z.coerce.number().int().positive().default(1),
	limit: z.coerce.number().int().positive().max(100).default(20),
});

export const purchaseIdParamSchema = z.object({
	id: z.string().trim().min(1, "Purchase ID is required"),
});

export const warehouseStockParamSchema = z.object({
	warehouseId: z.string().trim().min(1, "Warehouse ID is required"),
});

export const listWarehouseStockQuerySchema = z.object({
	search: z.string().trim().optional(),
	includeOutOfStock: booleanParamSchema,
});

export const listStockBatchesQuerySchema = z.object({
	warehouseId: z.string().trim().optional(),
	productId: z.string().trim().optional(),
	onlyAvailable: defaultTrueBooleanParamSchema,
	page: z.coerce.number().int().positive().default(1),
	limit: z.coerce.number().int().positive().max(100).default(50),
});

export const listStockLedgersQuerySchema = z.object({
	warehouseId: z.string().trim().optional(),
	productId: z.string().trim().optional(),
	batchId: z.string().trim().optional(),
	type: z.enum(STOCK_LEDGER_TYPES).optional(),
	page: z.coerce.number().int().positive().default(1),
	limit: z.coerce.number().int().positive().max(100).default(50),
});

export const fifoPreviewQuerySchema = z.object({
	warehouseId: z.string().trim().min(1, "Warehouse is required"),
	productId: z.string().trim().min(1, "Product is required"),
	qty: z.coerce.number().int().positive("Quantity must be greater than 0"),
});

export type CreatePurchaseInput = z.infer<typeof createPurchaseSchema>;
export type ListPurchasesQuery = z.infer<typeof listPurchasesQuerySchema>;
export type ListWarehouseStockQuery = z.infer<
	typeof listWarehouseStockQuerySchema
>;
export type ListStockBatchesQuery = z.infer<typeof listStockBatchesQuerySchema>;
export type ListStockLedgersQuery = z.infer<typeof listStockLedgersQuerySchema>;
export type FifoPreviewQuery = z.infer<typeof fifoPreviewQuerySchema>;
