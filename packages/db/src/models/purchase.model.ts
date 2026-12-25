import { generateId } from "@godamse/utils";
import type { InferSchemaType } from "mongoose";
import mongoose from "mongoose";

const { Schema, model } = mongoose;

const purchaseSchema = new Schema(
	{
		_id: { type: String, required: true, default: generateId },
		orgId: { type: String, required: true },
		warehouseId: { type: String, ref: "Warehouse", required: true },
		supplierId: { type: String, ref: "Supplier", required: true },
		supplierInvoiceNo: { type: String, trim: true, default: null },
		purchaseDate: { type: String, required: true },
		purchasedAt: { type: Date, required: true, default: Date.now },
		totalCostPaise: { type: Number, required: true, min: 0 },
		itemCount: { type: Number, required: true, min: 1 },
		note: { type: String, trim: true, default: null },
		clientRequestId: { type: String, trim: true, default: null },
		createdBy: { type: String, required: true },
	},
	{ collection: "purchases", timestamps: true }
);

purchaseSchema.index(
	{ orgId: 1, clientRequestId: 1 },
	{
		unique: true,
		partialFilterExpression: { clientRequestId: { $type: "string" } },
	}
);
purchaseSchema.index({ orgId: 1, warehouseId: 1, purchasedAt: -1 });
purchaseSchema.index({ orgId: 1, supplierId: 1, purchasedAt: -1 });

export type PurchaseDocument = InferSchemaType<typeof purchaseSchema>;

export const Purchase = model("Purchase", purchaseSchema);
