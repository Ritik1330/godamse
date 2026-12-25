import { generateId } from "@godamse/utils";
import type { InferSchemaType } from "mongoose";
import mongoose from "mongoose";

const { Schema, model } = mongoose;

export const CUSTOMER_LEDGER_TYPES = [
	"CREDIT_SALE",
	"CREDIT_COLLECTION",
	"ADJUSTMENT",
] as const;

export const CUSTOMER_LEDGER_REF_TYPES = ["SALE", "COLLECTION"] as const;

const customerLedgerSchema = new Schema(
	{
		_id: { type: String, required: true, default: generateId },
		orgId: { type: String, required: true },
		warehouseId: { type: String, ref: "Warehouse", required: true },
		customerId: { type: String, ref: "Customer", required: true },
		employeeId: { type: String, ref: "Employee", default: null },
		type: { type: String, enum: CUSTOMER_LEDGER_TYPES, required: true },
		amountPaise: { type: Number, required: true },
		balanceAfterPaise: { type: Number, required: true },
		paymentMode: { type: String, default: null },
		refType: { type: String, enum: CUSTOMER_LEDGER_REF_TYPES, required: true },
		refId: { type: String, required: true },
		note: { type: String, trim: true, default: null },
		clientRequestId: { type: String, trim: true, default: null },
		createdBy: { type: String, required: true },
	},
	{
		collection: "customerLedgers",
		timestamps: { createdAt: true, updatedAt: false },
	}
);

customerLedgerSchema.index({
	orgId: 1,
	warehouseId: 1,
	customerId: 1,
	createdAt: -1,
});
customerLedgerSchema.index(
	{ orgId: 1, clientRequestId: 1 },
	{
		unique: true,
		partialFilterExpression: { clientRequestId: { $type: "string" } },
	}
);

export type CustomerLedgerDocument = InferSchemaType<
	typeof customerLedgerSchema
>;

export const CustomerLedger = model("CustomerLedger", customerLedgerSchema);
