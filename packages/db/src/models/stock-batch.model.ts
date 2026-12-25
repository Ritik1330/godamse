import { generateId } from "@godamse/utils";
import type { InferSchemaType } from "mongoose";
import mongoose from "mongoose";

const { Schema, model } = mongoose;

export const STOCK_BATCH_SOURCE_TYPES = ["PURCHASE", "TRANSFER_IN"] as const;

const stockBatchSchema = new Schema(
	{
		_id: { type: String, required: true, default: generateId },
		orgId: { type: String, required: true },
		warehouseId: { type: String, ref: "Warehouse", required: true },
		productId: { type: String, ref: "Product", required: true },
		supplierId: { type: String, ref: "Supplier", default: null },
		purchaseId: { type: String, ref: "Purchase", default: null },
		sourceType: {
			type: String,
			enum: STOCK_BATCH_SOURCE_TYPES,
			required: true,
			default: "PURCHASE",
		},
		sourceTransferId: { type: String, default: null },
		sourceBatchId: { type: String, ref: "StockBatch", default: null },
		qtyReceived: { type: Number, required: true, min: 1 },
		qtyRemaining: { type: Number, required: true, min: 0 },
		unitCostPaise: { type: Number, required: true, min: 0 },
		purchasedAt: { type: Date, required: true, default: Date.now },
	},
	{ collection: "stockBatches", timestamps: true }
);

stockBatchSchema.index(
	{ orgId: 1, warehouseId: 1, productId: 1, purchasedAt: 1, _id: 1 },
	{ partialFilterExpression: { qtyRemaining: { $gt: 0 } } }
);
stockBatchSchema.index({ orgId: 1, purchaseId: 1 });
stockBatchSchema.index({ orgId: 1, warehouseId: 1, purchasedAt: -1 });

export type StockBatchDocument = InferSchemaType<typeof stockBatchSchema>;

export const StockBatch = model("StockBatch", stockBatchSchema);
