import { generateId } from "@godamse/utils";
import type { InferSchemaType } from "mongoose";
import mongoose from "mongoose";

const { Schema, model } = mongoose;

export const STOCK_LEDGER_TYPES = [
	"PURCHASE",
	"TRANSFER_OUT",
	"TRANSFER_IN",
	"DISPATCH",
	"RETURN",
	"DAMAGE_LOSS",
	"SHORTAGE_WORKER",
] as const;

export const STOCK_LEDGER_REF_TYPES = [
	"STOCK_BATCH",
	"PURCHASE",
	"WAREHOUSE_TRANSFER",
	"EMPLOYEE_BUCKET",
	"SALE",
] as const;

const stockLedgerSchema = new Schema(
	{
		_id: { type: String, required: true, default: generateId },
		orgId: { type: String, required: true },
		warehouseId: { type: String, ref: "Warehouse", required: true },
		productId: { type: String, ref: "Product", required: true },
		batchId: { type: String, ref: "StockBatch", required: true },
		type: { type: String, enum: STOCK_LEDGER_TYPES, required: true },
		qtyChange: { type: Number, required: true },
		batchQtyAfter: { type: Number, required: true, min: 0 },
		unitCostPaise: { type: Number, required: true, min: 0 },
		refType: { type: String, enum: STOCK_LEDGER_REF_TYPES, required: true },
		refId: { type: String, required: true },
		clientRequestId: { type: String, trim: true, default: null },
		note: { type: String, trim: true, default: null },
		createdBy: { type: String, required: true },
	},
	{
		collection: "stockLedgers",
		timestamps: { createdAt: true, updatedAt: false },
	}
);

stockLedgerSchema.index({
	orgId: 1,
	warehouseId: 1,
	productId: 1,
	createdAt: -1,
});
stockLedgerSchema.index({ orgId: 1, batchId: 1, createdAt: -1 });

export type StockLedgerDocument = InferSchemaType<typeof stockLedgerSchema>;

export const StockLedger = model("StockLedger", stockLedgerSchema);
