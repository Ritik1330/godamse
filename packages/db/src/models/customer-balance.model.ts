import { generateId } from "@godamse/utils";
import type { InferSchemaType } from "mongoose";
import mongoose from "mongoose";

const { Schema, model } = mongoose;

const customerBalanceSchema = new Schema(
	{
		_id: { type: String, required: true, default: generateId },
		orgId: { type: String, required: true },
		warehouseId: { type: String, ref: "Warehouse", required: true },
		customerId: { type: String, ref: "Customer", required: true },
		balancePaise: { type: Number, required: true, default: 0 },
		assignedEmployeeId: { type: String, ref: "Employee", default: null },
	},
	{ collection: "customerBalances", timestamps: true }
);

customerBalanceSchema.index(
	{ orgId: 1, warehouseId: 1, customerId: 1 },
	{ unique: true }
);
customerBalanceSchema.index({
	orgId: 1,
	warehouseId: 1,
	assignedEmployeeId: 1,
});

export type CustomerBalanceDocument = InferSchemaType<
	typeof customerBalanceSchema
>;

export const CustomerBalance = model("CustomerBalance", customerBalanceSchema);
