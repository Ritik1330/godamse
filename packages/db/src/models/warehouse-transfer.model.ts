import { generateId } from "@godamse/utils";
import type { InferSchemaType } from "mongoose";
import mongoose from "mongoose";

const { Schema, model } = mongoose;

export const TRANSFER_PAYMENT_STATUSES = [
	"PENDING",
	"PARTIAL",
	"PAID",
] as const;

export const TRANSFER_PAYMENT_MODES = [
	"CASH",
	"BANK_TRANSFER",
	"UPI",
	"ADJUSTMENT",
] as const;

const transferBatchAllocationSchema = new Schema(
	{
		sourceBatchId: { type: String, ref: "StockBatch", required: true },
		targetBatchId: { type: String, ref: "StockBatch", required: true },
		qty: { type: Number, required: true, min: 1 },
		unitCostPaise: { type: Number, required: true, min: 0 },
		purchasedAt: { type: Date, required: true },
	},
	{ _id: false }
);

const transferItemSchema = new Schema(
	{
		productId: { type: String, ref: "Product", required: true },
		productName: { type: String, required: true },
		sku: { type: String, required: true },
		packUnit: { type: String, required: true },
		subUnit: { type: String, default: null },
		unitsPerPack: { type: Number, default: null },
		qty: { type: Number, required: true, min: 1 },
		totalCostPaise: { type: Number, required: true, min: 0 },
		batchAllocations: {
			type: [transferBatchAllocationSchema],
			required: true,
			default: [],
		},
	},
	{ _id: false }
);

const transferPaymentEntrySchema = new Schema(
	{
		_id: { type: String, required: true, default: generateId },
		amountPaise: { type: Number, required: true, min: 1 },
		mode: { type: String, enum: TRANSFER_PAYMENT_MODES, required: true },
		note: { type: String, trim: true, default: null },
		clientRequestId: { type: String, trim: true, default: null },
		paidAt: { type: Date, required: true, default: Date.now },
		recordedBy: { type: String, required: true },
	},
	{ _id: false }
);

const warehouseTransferSchema = new Schema(
	{
		_id: { type: String, required: true, default: generateId },
		orgId: { type: String, required: true },
		fromWarehouseId: { type: String, ref: "Warehouse", required: true },
		toWarehouseId: { type: String, ref: "Warehouse", required: true },
		transferDate: { type: String, required: true },
		transferredAt: { type: Date, required: true, default: Date.now },
		items: { type: [transferItemSchema], required: true, default: [] },
		transferAmountPaise: { type: Number, required: true, min: 0 },
		paidAmountPaise: { type: Number, required: true, min: 0, default: 0 },
		paymentStatus: {
			type: String,
			enum: TRANSFER_PAYMENT_STATUSES,
			required: true,
			default: "PENDING",
		},
		paymentMode: {
			type: String,
			enum: TRANSFER_PAYMENT_MODES,
			default: null,
		},
		paymentNote: { type: String, trim: true, default: null },
		settledAt: { type: Date, default: null },
		paymentHistory: {
			type: [transferPaymentEntrySchema],
			required: true,
			default: [],
		},
		note: { type: String, trim: true, default: null },
		clientRequestId: { type: String, trim: true, default: null },
		createdBy: { type: String, required: true },
	},
	{ collection: "warehouseTransfers", timestamps: true }
);

warehouseTransferSchema.index(
	{ orgId: 1, clientRequestId: 1 },
	{
		unique: true,
		partialFilterExpression: { clientRequestId: { $type: "string" } },
	}
);
warehouseTransferSchema.index({ orgId: 1, transferredAt: -1 });
warehouseTransferSchema.index({
	orgId: 1,
	paymentStatus: 1,
	transferredAt: -1,
});
warehouseTransferSchema.index({
	orgId: 1,
	fromWarehouseId: 1,
	transferredAt: -1,
});
warehouseTransferSchema.index({
	orgId: 1,
	toWarehouseId: 1,
	transferredAt: -1,
});

export type WarehouseTransferDocument = InferSchemaType<
	typeof warehouseTransferSchema
>;

export const WarehouseTransfer = model(
	"WarehouseTransfer",
	warehouseTransferSchema
);
