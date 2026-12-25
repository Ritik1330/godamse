import type { InferSchemaType } from "mongoose";
import mongoose from "mongoose";

const { Schema, model } = mongoose;

const counterSchema = new Schema(
	{
		_id: { type: String, required: true },
		seq: { type: Number, required: true, default: 0 },
	},
	{ collection: "counters", timestamps: true }
);

export type CounterDocument = InferSchemaType<typeof counterSchema>;

export const Counter = model("Counter", counterSchema);
