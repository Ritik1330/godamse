import { generateId } from "@godamse/utils";
import type { InferSchemaType } from "mongoose";
import mongoose from "mongoose";

const { Schema, model } = mongoose;

const dailyEmployeeStatsSchema = new Schema(
	{
		_id: { type: String, required: true, default: generateId },
		orgId: { type: String, required: true },
		warehouseId: { type: String, ref: "Warehouse", required: true },
		employeeId: { type: String, ref: "Employee", required: true },
		statDate: { type: String, required: true },
		taxableRevenuePaise: { type: Number, required: true, default: 0 },
		totalRevenuePaise: { type: Number, required: true, default: 0 },
		cgstPaise: { type: Number, required: true, default: 0 },
		sgstPaise: { type: Number, required: true, default: 0 },
		cogsPaise: { type: Number, required: true, default: 0 },
		grossProfitPaise: { type: Number, required: true, default: 0 },
		qtySold: { type: Number, required: true, default: 0 },
		billCount: { type: Number, required: true, default: 0 },
		cashPaise: { type: Number, required: true, default: 0 },
		workerUpiPaise: { type: Number, required: true, default: 0 },
		warehouseUpiPaise: { type: Number, required: true, default: 0 },
		creditPaise: { type: Number, required: true, default: 0 },
		creditCollectedPaise: { type: Number, required: true, default: 0 },
	},
	{ collection: "dailyEmployeeStats", timestamps: true }
);

dailyEmployeeStatsSchema.index(
	{ orgId: 1, warehouseId: 1, employeeId: 1, statDate: 1 },
	{ unique: true }
);
dailyEmployeeStatsSchema.index({ orgId: 1, statDate: -1 });

export type DailyEmployeeStatsDocument = InferSchemaType<
	typeof dailyEmployeeStatsSchema
>;

export const DailyEmployeeStats = model(
	"DailyEmployeeStats",
	dailyEmployeeStatsSchema
);
