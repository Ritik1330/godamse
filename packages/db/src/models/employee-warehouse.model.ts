import { generateId } from "@godamse/utils";
import type { InferSchemaType } from "mongoose";
import mongoose from "mongoose";

const { Schema, model } = mongoose;

export const WAREHOUSE_EMPLOYEE_ROLES = ["MANAGER", "WORKER"] as const;

const employeeWarehouseSchema = new Schema(
	{
		_id: { type: String, required: true, default: generateId },
		orgId: { type: String, required: true },
		employeeId: { type: String, ref: "Employee", required: true },
		warehouseId: { type: String, ref: "Warehouse", required: true },
		role: {
			type: String,
			enum: WAREHOUSE_EMPLOYEE_ROLES,
			required: true,
			default: "WORKER",
		},
		isActive: { type: Boolean, required: true, default: true },
		assignedAt: { type: Date, required: true, default: Date.now },
		unassignedAt: { type: Date, default: null },
	},
	{ collection: "employeeWarehouses", timestamps: true }
);

employeeWarehouseSchema.index(
	{ orgId: 1, employeeId: 1, warehouseId: 1 },
	{
		unique: true,
		partialFilterExpression: { isActive: true },
	}
);
employeeWarehouseSchema.index({ orgId: 1, warehouseId: 1, isActive: 1 });
employeeWarehouseSchema.index({ orgId: 1, employeeId: 1, isActive: 1 });

export type EmployeeWarehouseDocument = InferSchemaType<
	typeof employeeWarehouseSchema
>;

export const EmployeeWarehouse = model(
	"EmployeeWarehouse",
	employeeWarehouseSchema
);
