import { generateId } from "@godamse/utils";
import type { InferSchemaType } from "mongoose";
import mongoose from "mongoose";

const { Schema, model } = mongoose;

const warehouseSchema = new Schema(
	{
		_id: { type: String, required: true, default: generateId },
		orgId: { type: String, required: true },
		name: { type: String, required: true, trim: true },
		code: { type: String, required: true, trim: true, uppercase: true },
		address: { type: String, trim: true },
		phone: { type: String, trim: true },
		upiId: { type: String, trim: true },
		isActive: { type: Boolean, required: true, default: true },
	},
	{ collection: "warehouses", timestamps: true }
);

warehouseSchema.index({ orgId: 1, code: 1 }, { unique: true });
warehouseSchema.index({ orgId: 1, isActive: 1, name: 1 });

export type WarehouseDocument = InferSchemaType<typeof warehouseSchema>;

export const Warehouse = model("Warehouse", warehouseSchema);
