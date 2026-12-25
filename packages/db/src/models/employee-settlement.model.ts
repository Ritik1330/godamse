import { generateId } from "@godamse/utils";
import type { InferSchemaType } from "mongoose";
import mongoose from "mongoose";

const { Schema, model } = mongoose;

export const SETTLEMENT_STATUSES = ["PENDING", "PARTIAL", "SETTLED"] as const;

const employeeSettlementSchema = new Schema(
	{
		_id: { type: String, required: true, default: generateId },
		orgId: { type: String, required: true },
		warehouseId: { type: String, ref: "Warehouse", required: true },
		employeeId: { type: String, ref: "Employee", required: true },
		employeeName: { type: String, required: true },
		settlementDate: { type: String, required: true },
		qtyDispatched: { type: Number, required: true, default: 0, min: 0 },
		qtySold: { type: Number, required: true, default: 0, min: 0 },
		qtyReturned: { type: Number, required: true, default: 0, min: 0 },
		qtyDamaged: { type: Number, required: true, default: 0, min: 0 },
		qtyShort: { type: Number, required: true, default: 0, min: 0 },
		cashDuePaise: { type: Number, required: true, default: 0, min: 0 },
		workerUpiDuePaise: { type: Number, required: true, default: 0, min: 0 },
		creditCollectedCashPaise: {
			type: Number,
			required: true,
			default: 0,
			min: 0,
		},
		creditCollectedWorkerUpiPaise: {
			type: Number,
			required: true,
			default: 0,
			min: 0,
		},
		shortageRecoveryPaise: { type: Number, required: true, default: 0, min: 0 },
		companyLossPaise: { type: Number, required: true, default: 0, min: 0 },
		expectedAmountPaise: { type: Number, required: true, default: 0, min: 0 },
		cashSubmittedPaise: { type: Number, required: true, default: 0, min: 0 },
		workerUpiSubmittedPaise: {
			type: Number,
			required: true,
			default: 0,
			min: 0,
		},
		shortageAmountPaise: { type: Number, required: true, default: 0, min: 0 },
		status: {
			type: String,
			enum: SETTLEMENT_STATUSES,
			required: true,
			default: "PENDING",
		},
		utrNote: { type: String, trim: true, default: null },
		note: { type: String, trim: true, default: null },
		settledAt: { type: Date, default: null },
		createdBy: { type: String, required: true },
	},
	{ collection: "employeeSettlements", timestamps: true }
);

employeeSettlementSchema.index(
	{ orgId: 1, warehouseId: 1, employeeId: 1, settlementDate: 1 },
	{ unique: true }
);
employeeSettlementSchema.index({
	orgId: 1,
	warehouseId: 1,
	status: 1,
	settlementDate: -1,
});

export type EmployeeSettlementDocument = InferSchemaType<
	typeof employeeSettlementSchema
>;

export const EmployeeSettlement = model(
	"EmployeeSettlement",
	employeeSettlementSchema
);
