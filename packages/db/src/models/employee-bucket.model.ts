import { generateId } from "@godamse/utils";
import type { InferSchemaType } from "mongoose";
import mongoose from "mongoose";

const { Schema, model } = mongoose;

export const BUCKET_STATUSES = ["OPEN", "CLOSED"] as const;

const bucketItemSchema = new Schema(
	{
		_id: { type: String, required: true, default: generateId },
		productId: { type: String, ref: "Product", required: true },
		productName: { type: String, required: true },
		sku: { type: String, required: true },
		packUnit: { type: String, required: true },
		subUnit: { type: String, default: null },
		unitsPerPack: { type: Number, default: null },
		cgstPercent: { type: Number, required: true, default: 0 },
		sgstPercent: { type: Number, required: true, default: 0 },
		defaultSellingPricePaise: { type: Number, default: null },
		sourceBatchId: { type: String, ref: "StockBatch", required: true },
		unitCostPaise: { type: Number, required: true, min: 0 },
		purchasedAt: { type: Date, required: true },
		qtyDispatched: { type: Number, required: true, min: 1 },
		qtySold: { type: Number, required: true, default: 0, min: 0 },
		qtyReturned: { type: Number, required: true, default: 0, min: 0 },
		qtyDamaged: { type: Number, required: true, default: 0, min: 0 },
		qtyShort: { type: Number, required: true, default: 0, min: 0 },
	},
	{ _id: false }
);

const employeeBucketSchema = new Schema(
	{
		_id: { type: String, required: true, default: generateId },
		orgId: { type: String, required: true },
		warehouseId: { type: String, ref: "Warehouse", required: true },
		employeeId: { type: String, ref: "Employee", required: true },
		employeeName: { type: String, required: true },
		bucketDate: { type: String, required: true },
		status: {
			type: String,
			enum: BUCKET_STATUSES,
			required: true,
			default: "OPEN",
		},
		items: { type: [bucketItemSchema], required: true, default: [] },
		dispatchedAt: { type: Date, required: true, default: Date.now },
		closedAt: { type: Date, default: null },
		note: { type: String, trim: true, default: null },
		clientRequestId: { type: String, trim: true, default: null },
		createdBy: { type: String, required: true },
	},
	{ collection: "employeeBuckets", timestamps: true }
);

employeeBucketSchema.index(
	{ orgId: 1, employeeId: 1 },
	{ unique: true, partialFilterExpression: { status: "OPEN" } }
);
employeeBucketSchema.index(
	{ orgId: 1, clientRequestId: 1 },
	{
		unique: true,
		partialFilterExpression: { clientRequestId: { $type: "string" } },
	}
);
employeeBucketSchema.index({
	orgId: 1,
	warehouseId: 1,
	bucketDate: -1,
	employeeId: 1,
});

export type EmployeeBucketDocument = InferSchemaType<
	typeof employeeBucketSchema
>;

export const EmployeeBucket = model("EmployeeBucket", employeeBucketSchema);
