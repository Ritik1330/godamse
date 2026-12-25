import { generateId } from "@godamse/utils";
import type { InferSchemaType } from "mongoose";
import mongoose from "mongoose";

const { Schema, model } = mongoose;

const expenseSchema = new Schema(
	{
		_id: { type: String, required: true, default: generateId },
		orgId: { type: String, required: true },
		warehouseId: { type: String, ref: "Warehouse", default: null },
		category: { type: String, required: true, trim: true },
		amountPaise: { type: Number, required: true, min: 1 },
		expenseDate: { type: String, required: true },
		note: { type: String, trim: true, default: null },
		createdBy: { type: String, required: true },
	},
	{ collection: "expenses", timestamps: true }
);

expenseSchema.index({ orgId: 1, expenseDate: -1 });
expenseSchema.index({ orgId: 1, warehouseId: 1, expenseDate: -1 });

export type ExpenseDocument = InferSchemaType<typeof expenseSchema>;

export const Expense = model("Expense", expenseSchema);
