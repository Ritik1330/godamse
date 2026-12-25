import {
	TRANSFER_PAYMENT_MODES,
	TRANSFER_PAYMENT_STATUSES,
} from "@godamse/db/models/warehouse-transfer.model";
import { isValidDateKey } from "@godamse/utils";
import { z } from "zod";

const dateKeySchema = z
	.string()
	.refine(isValidDateKey, "Date must be in YYYY-MM-DD format");

export const transferItemInputSchema = z.object({
	productId: z.string().trim().min(1, "Product is required"),
	qty: z.coerce
		.number()
		.int("Quantity must be a whole number")
		.positive("Quantity must be greater than 0"),
});

export const createTransferSchema = z
	.object({
		fromWarehouseId: z.string().trim().min(1, "Source warehouse is required"),
		toWarehouseId: z
			.string()
			.trim()
			.min(1, "Destination warehouse is required"),
		transferredAt: z
			.string()
			.trim()
			.min(1)
			.refine(
				(value) => !Number.isNaN(Date.parse(value)),
				"Invalid transfer date"
			)
			.optional(),
		items: z
			.array(transferItemInputSchema)
			.min(1, "Add at least one product line"),
		initialPaidAmountPaise: z.coerce
			.number()
			.int("Amount must be in integer paise")
			.min(0, "Amount cannot be negative")
			.default(0),
		paymentMode: z.enum(TRANSFER_PAYMENT_MODES).optional(),
		paymentNote: z.string().trim().max(300).optional(),
		note: z.string().trim().max(500).optional(),
		clientRequestId: z.string().trim().min(1).max(100).optional(),
	})
	.refine((data) => data.fromWarehouseId !== data.toWarehouseId, {
		message: "Source and destination warehouses must be different",
		path: ["toWarehouseId"],
	});

export const recordTransferPaymentSchema = z.object({
	amountPaise: z.coerce
		.number()
		.int("Amount must be in integer paise")
		.positive("Payment amount must be greater than 0"),
	mode: z.enum(TRANSFER_PAYMENT_MODES),
	note: z.string().trim().max(300).optional(),
	clientRequestId: z.string().trim().min(1).max(100).optional(),
});

export const listTransfersQuerySchema = z.object({
	fromWarehouseId: z.string().trim().optional(),
	toWarehouseId: z.string().trim().optional(),
	paymentStatus: z.enum(TRANSFER_PAYMENT_STATUSES).optional(),
	fromDate: dateKeySchema.optional(),
	toDate: dateKeySchema.optional(),
	page: z.coerce.number().int().positive().default(1),
	limit: z.coerce.number().int().positive().max(100).default(20),
});

export const transferIdParamSchema = z.object({
	id: z.string().trim().min(1, "Transfer ID is required"),
});

export type CreateTransferInput = z.infer<typeof createTransferSchema>;
export type RecordTransferPaymentInput = z.infer<
	typeof recordTransferPaymentSchema
>;
export type ListTransfersQuery = z.infer<typeof listTransfersQuerySchema>;
