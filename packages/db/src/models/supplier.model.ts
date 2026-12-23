import { generateId } from "@godamse/utils";
import type { InferSchemaType } from "mongoose";
import mongoose from "mongoose";

const { Schema, model } = mongoose;

const supplierSchema = new Schema(
	{
		_id: { type: String, required: true, default: generateId },
		orgId: { type: String, required: true },
		name: { type: String, required: true, trim: true },
		phone: { type: String, trim: true },
		gstin: { type: String, trim: true, uppercase: true },
		address: { type: String, trim: true },
		isActive: { type: Boolean, required: true, default: true },
	},
	{ collection: "suppliers", timestamps: true }
);

supplierSchema.index({ orgId: 1, isActive: 1, name: 1 });

export type SupplierDocument = InferSchemaType<typeof supplierSchema>;

export const Supplier = model("Supplier", supplierSchema);
