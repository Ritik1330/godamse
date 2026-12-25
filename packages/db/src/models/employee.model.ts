import { generateId } from "@godamse/utils";
import type { InferSchemaType } from "mongoose";
import mongoose from "mongoose";

const { Schema, model } = mongoose;

const employeeSchema = new Schema(
	{
		_id: { type: String, required: true, default: generateId },
		orgId: { type: String, required: true },
		name: { type: String, required: true, trim: true },
		phone: { type: String, trim: true },
		userId: { type: String, default: null },
		isActive: { type: Boolean, required: true, default: true },
	},
	{ collection: "employees", timestamps: true }
);

employeeSchema.index(
	{ orgId: 1, userId: 1 },
	{
		unique: true,
		partialFilterExpression: { userId: { $type: "string" } },
	}
);
employeeSchema.index({ orgId: 1, isActive: 1, name: 1 });

export type EmployeeDocument = InferSchemaType<typeof employeeSchema>;

export const Employee = model("Employee", employeeSchema);
