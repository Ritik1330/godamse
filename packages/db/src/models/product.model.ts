import { generateId } from "@godamse/utils";
import type { InferSchemaType } from "mongoose";
import mongoose from "mongoose";

const { Schema, model } = mongoose;

const productSchema = new Schema(
	{
		_id: { type: String, required: true, default: generateId },
		orgId: { type: String, required: true },
		name: { type: String, required: true, trim: true },
		sku: { type: String, required: true, trim: true, uppercase: true },
		packUnit: { type: String, required: true, trim: true, default: "case" },
		subUnit: { type: String, trim: true },
		unitsPerPack: { type: Number, min: 1 },
		defaultSellingPricePaise: { type: Number, min: 0 },
		cgstPercent: { type: Number, required: true, min: 0, max: 50, default: 0 },
		sgstPercent: { type: Number, required: true, min: 0, max: 50, default: 0 },
		isActive: { type: Boolean, required: true, default: true },
	},
	{ collection: "products", timestamps: true }
);

productSchema.index({ orgId: 1, sku: 1 }, { unique: true });
productSchema.index({ orgId: 1, isActive: 1, name: 1 });

export type ProductDocument = InferSchemaType<typeof productSchema>;

export const Product = model("Product", productSchema);
