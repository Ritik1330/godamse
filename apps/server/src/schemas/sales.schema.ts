import { BUCKET_STATUSES } from "@godamse/db/models/employee-bucket.model";
import { SALE_PAYMENT_MODES } from "@godamse/db/models/sale.model";
import { isValidDateKey } from "@godamse/utils";
import { z } from "zod";

const dateKeySchema = z
	.string()
	.refine(isValidDateKey, "Date must be in YYYY-MM-DD format");

export const dispatchBucketItemSchema = z.object({
	productId: z.string().trim().min(1, "Product is required"),
	qty: z.coerce
		.number()
		.int("Quantity must be a whole number")
		.positive("Quantity must be greater than 0"),
});

export const dispatchBucketSchema = z.object({
	warehouseId: z.string().trim().min(1, "Warehouse is required"),
	employeeId: z.string().trim().min(1, "Employee is required"),
	bucketDate: dateKeySchema.optional(),
	note: z.string().trim().max(500).optional(),
	clientRequestId: z.string().trim().min(1).max(100).optional(),
	items: z
		.array(dispatchBucketItemSchema)
		.min(1, "Add at least one product line"),
});

export const listBucketsQuerySchema = z.object({
	warehouseId: z.string().trim().optional(),
	employeeId: z.string().trim().optional(),
	status: z.enum(BUCKET_STATUSES).optional(),
	bucketDate: dateKeySchema.optional(),
	page: z.coerce.number().int().positive().default(1),
	limit: z.coerce.number().int().positive().max(100).default(20),
});

export const bucketIdParamSchema = z.object({
	id: z.string().trim().min(1, "Bucket ID is required"),
});

export const saleItemInputSchema = z.object({
	productId: z.string().trim().min(1, "Product is required"),
	qty: z.coerce
		.number()
		.int("Quantity must be a whole number")
		.positive("Quantity must be greater than 0"),
	sellingPricePaise: z.coerce
		.number()
		.int("Selling price must be in integer paise")
		.min(0, "Selling price cannot be negative"),
});

export const salePaymentInputSchema = z.object({
	mode: z.enum(SALE_PAYMENT_MODES),
	amountPaise: z.coerce
		.number()
		.int("Payment amount must be in integer paise")
		.positive("Payment amount must be greater than 0"),
	note: z.string().trim().max(200).optional(),
});

export const createSaleSchema = z
	.object({
		bucketId: z.string().trim().min(1, "Open bucket is required"),
		customerId: z.string().trim().min(1).optional(),
		items: z.array(saleItemInputSchema).min(1, "Add at least one product line"),
		payments: z
			.array(salePaymentInputSchema)
			.min(1, "Add at least one payment line"),
		note: z.string().trim().max(500).optional(),
		clientRequestId: z.string().trim().min(1).max(100).optional(),
	})
	.refine(
		(data) => {
			const hasCredit = data.payments.some((p) => p.mode === "CREDIT");
			return !hasCredit || Boolean(data.customerId);
		},
		{
			message: "Customer (shop) is required for CREDIT / udhar bills",
			path: ["customerId"],
		}
	);

export const listSalesQuerySchema = z.object({
	warehouseId: z.string().trim().optional(),
	employeeId: z.string().trim().optional(),
	customerId: z.string().trim().optional(),
	fromDate: dateKeySchema.optional(),
	toDate: dateKeySchema.optional(),
	page: z.coerce.number().int().positive().default(1),
	limit: z.coerce.number().int().positive().max(100).default(20),
});

export const saleIdParamSchema = z.object({
	id: z.string().trim().min(1, "Sale ID is required"),
});

export const billTokenParamSchema = z.object({
	billToken: z.string().trim().min(8, "Invalid invoice token"),
});

export type DispatchBucketInput = z.infer<typeof dispatchBucketSchema>;
export type ListBucketsQuery = z.infer<typeof listBucketsQuerySchema>;
export type CreateSaleInput = z.infer<typeof createSaleSchema>;
export type ListSalesQuery = z.infer<typeof listSalesQuerySchema>;
