import type { ClientSession } from "@godamse/db";
import { mongoose } from "@godamse/db";
import { CustomerLedger } from "@godamse/db/models/customer-ledger.model";
import { EmployeeBucket } from "@godamse/db/models/employee-bucket.model";
import { EmployeeSettlement } from "@godamse/db/models/employee-settlement.model";
import { Sale } from "@godamse/db/models/sale.model";
import { StockBatch } from "@godamse/db/models/stock-batch.model";
import { StockLedger } from "@godamse/db/models/stock-ledger.model";
import { HTTPException } from "hono/http-exception";
import type { CloseBucketInput } from "../../schemas/operations.schema";
import { getBucketById } from "./bucket.service";

type BucketSlice = {
	productId: string;
	productName: string;
	purchasedAt: Date;
	qtyDamaged: number;
	qtyDispatched: number;
	qtyReturned: number;
	qtyShort: number;
	qtySold: number;
	sourceBatchId: string;
	unitCostPaise: number;
};

const computeExpectedSettlementPaise = (fields: {
	cashDuePaise: number;
	creditCollectedCashPaise: number;
	creditCollectedWorkerUpiPaise: number;
	shortageRecoveryPaise: number;
	workerUpiDuePaise: number;
}): number =>
	fields.cashDuePaise +
	fields.workerUpiDuePaise +
	fields.creditCollectedCashPaise +
	fields.creditCollectedWorkerUpiPaise +
	fields.shortageRecoveryPaise;

const resolveRecoveryPaise = (
	disposition: "COMPANY_LOSS" | "WORKER_RECOVERY" | "SPLIT",
	fifoLossCostPaise: number,
	requestedRecoveryPaise: number
): { companyLossPaise: number; recoveryPaise: number } => {
	if (disposition === "COMPANY_LOSS" || fifoLossCostPaise <= 0) {
		return { companyLossPaise: fifoLossCostPaise, recoveryPaise: 0 };
	}
	if (disposition === "WORKER_RECOVERY") {
		return { companyLossPaise: 0, recoveryPaise: fifoLossCostPaise };
	}
	const clamped = Math.min(
		fifoLossCostPaise,
		Math.max(0, requestedRecoveryPaise)
	);
	return {
		companyLossPaise: Math.max(0, fifoLossCostPaise - clamped),
		recoveryPaise: clamped,
	};
};

const deriveSettlementStatus = (
	expectedPaise: number,
	submittedPaise: number
): "PENDING" | "PARTIAL" | "SETTLED" => {
	if (submittedPaise >= expectedPaise) {
		return "SETTLED";
	}
	if (submittedPaise > 0) {
		return "PARTIAL";
	}
	return "PENDING";
};

const allocateCloseForProduct = (
	slices: Array<{ index: number; remaining: number; slice: BucketSlice }>,
	line: CloseBucketInput["items"][number],
	productName: string
) => {
	const totalRemaining = slices.reduce(
		(sum, entry) => sum + entry.remaining,
		0
	);
	const accounted = line.returnedQty + line.damagedQty + line.shortQty;
	if (accounted !== totalRemaining) {
		throw new HTTPException(400, {
			message: `Reconciliation mismatch for ${productName}: expected ${totalRemaining} remaining unit(s), got ${accounted} (returned + damaged + short).`,
		});
	}

	let needReturn = line.returnedQty;
	let needDamage = line.damagedQty;
	let needShort = line.shortQty;
	let fifoLossCostPaise = 0;

	const ops: Array<{
		batchId: string;
		damaged: number;
		index: number;
		productId: string;
		returned: number;
		short: number;
		unitCostPaise: number;
	}> = [];

	for (const entry of slices) {
		if (entry.remaining <= 0) {
			continue;
		}
		let left = entry.remaining;
		const returned = Math.min(left, needReturn);
		left -= returned;
		needReturn -= returned;

		const damaged = Math.min(left, needDamage);
		left -= damaged;
		needDamage -= damaged;

		const short = Math.min(left, needShort);
		left -= short;
		needShort -= short;

		fifoLossCostPaise += (damaged + short) * entry.slice.unitCostPaise;
		ops.push({
			index: entry.index,
			productId: entry.slice.productId,
			batchId: entry.slice.sourceBatchId,
			returned,
			damaged,
			short,
			unitCostPaise: entry.slice.unitCostPaise,
		});
	}

	const { companyLossPaise, recoveryPaise } = resolveRecoveryPaise(
		line.disposition,
		fifoLossCostPaise,
		line.recoveryAmountPaise
	);

	return { ops, companyLossPaise, recoveryPaise };
};

type CloseLedgerDoc = {
	batchId: string;
	batchQtyAfter: number;
	clientRequestId: string | null;
	createdBy: string;
	note: string | null;
	orgId: string;
	productId: string;
	qtyChange: number;
	refId: string;
	refType: "EMPLOYEE_BUCKET";
	type: "DAMAGE_LOSS" | "RETURN" | "SHORTAGE_WORKER";
	unitCostPaise: number;
	warehouseId: string;
};

const groupBucketSlices = (items: BucketSlice[]) => {
	const slicesByProduct = new Map<
		string,
		Array<{ index: number; remaining: number; slice: BucketSlice }>
	>();

	for (let idx = 0; idx < items.length; idx += 1) {
		const slice = items[idx];
		if (!slice) {
			continue;
		}
		const remaining =
			slice.qtyDispatched -
			slice.qtySold -
			slice.qtyReturned -
			slice.qtyDamaged -
			slice.qtyShort;
		const list = slicesByProduct.get(slice.productId) ?? [];
		list.push({ index: idx, slice, remaining });
		slicesByProduct.set(slice.productId, list);
	}

	return slicesByProduct;
};

const buildCloseMutations = (
	orgId: string,
	actorUserId: string,
	bucket: { _id: string; warehouseId: string; items: BucketSlice[] },
	input: CloseBucketInput
) => {
	const lineMap = new Map(input.items.map((item) => [item.productId, item]));
	const slicesByProduct = groupBucketSlices(bucket.items);
	const incBucketFields: Record<string, number> = {};
	const restoreByBatch = new Map<string, number>();
	const ledgerDocs: CloseLedgerDoc[] = [];

	let totalDispatched = 0;
	let totalSold = 0;
	let totalReturned = 0;
	let totalDamaged = 0;
	let totalShort = 0;
	let totalCompanyLossPaise = 0;
	let totalRecoveryPaise = 0;

	const makeLedger = (
		type: "DAMAGE_LOSS" | "SHORTAGE_WORKER",
		op: {
			batchId: string;
			productId: string;
			unitCostPaise: number;
		},
		qty: number
	): CloseLedgerDoc => ({
		orgId,
		warehouseId: bucket.warehouseId,
		productId: op.productId,
		batchId: op.batchId,
		type,
		qtyChange: -qty,
		batchQtyAfter: 0,
		unitCostPaise: op.unitCostPaise,
		refType: "EMPLOYEE_BUCKET",
		refId: bucket._id,
		clientRequestId: input.clientRequestId || null,
		note: input.note || null,
		createdBy: actorUserId,
	});

	for (const [productId, slices] of slicesByProduct.entries()) {
		const productName = slices[0]?.slice.productName ?? productId;
		for (const entry of slices) {
			totalDispatched += entry.slice.qtyDispatched;
			totalSold += entry.slice.qtySold;
		}

		const line = lineMap.get(productId) ?? {
			productId,
			returnedQty: 0,
			damagedQty: 0,
			shortQty: 0,
			disposition: "COMPANY_LOSS" as const,
			recoveryAmountPaise: 0,
		};

		const { ops, companyLossPaise, recoveryPaise } = allocateCloseForProduct(
			slices,
			line,
			productName
		);

		totalReturned += line.returnedQty;
		totalDamaged += line.damagedQty;
		totalShort += line.shortQty;
		totalCompanyLossPaise += companyLossPaise;
		totalRecoveryPaise += recoveryPaise;

		for (const op of ops) {
			if (op.returned > 0) {
				incBucketFields[`items.${op.index}.qtyReturned`] = op.returned;
				restoreByBatch.set(
					op.batchId,
					(restoreByBatch.get(op.batchId) ?? 0) + op.returned
				);
			}
			if (op.damaged > 0) {
				incBucketFields[`items.${op.index}.qtyDamaged`] = op.damaged;
				ledgerDocs.push(makeLedger("DAMAGE_LOSS", op, op.damaged));
			}
			if (op.short > 0) {
				incBucketFields[`items.${op.index}.qtyShort`] = op.short;
				ledgerDocs.push(makeLedger("SHORTAGE_WORKER", op, op.short));
			}
		}
	}

	return {
		incBucketFields,
		restoreByBatch,
		ledgerDocs,
		totals: {
			totalDispatched,
			totalSold,
			totalReturned,
			totalDamaged,
			totalShort,
			totalCompanyLossPaise,
			totalRecoveryPaise,
		},
	};
};

const restoreReturnedBatches = async (
	params: {
		actorUserId: string;
		bucketId: string;
		clientRequestId?: string;
		ledgerDocs: CloseLedgerDoc[];
		note?: string;
		orgId: string;
		restoreByBatch: Map<string, number>;
		warehouseId: string;
	},
	session: ClientSession
) => {
	const qtyAfterByBatch = new Map<string, number>();

	for (const [batchId, qty] of params.restoreByBatch.entries()) {
		// biome-ignore lint/performance/noAwaitInLoops: MongoDB replica-set transactions require sequential operations per session
		const updatedBatch = await StockBatch.findOneAndUpdate(
			{ _id: batchId, orgId: params.orgId },
			{ $inc: { qtyRemaining: qty } },
			{ new: true, session }
		).lean();
		if (!updatedBatch) {
			throw new HTTPException(404, {
				message: `Original stock batch not found: ${batchId}`,
			});
		}

		qtyAfterByBatch.set(batchId, updatedBatch.qtyRemaining);
		params.ledgerDocs.push({
			orgId: params.orgId,
			warehouseId: params.warehouseId,
			productId: updatedBatch.productId,
			batchId,
			type: "RETURN",
			qtyChange: qty,
			batchQtyAfter: updatedBatch.qtyRemaining,
			unitCostPaise: updatedBatch.unitCostPaise,
			refType: "EMPLOYEE_BUCKET",
			refId: params.bucketId,
			clientRequestId: params.clientRequestId || null,
			note: params.note || null,
			createdBy: params.actorUserId,
		});
	}

	for (const entry of params.ledgerDocs) {
		if (entry.type === "RETURN") {
			continue;
		}
		const restoredQty = qtyAfterByBatch.get(entry.batchId);
		if (restoredQty !== undefined) {
			entry.batchQtyAfter = restoredQty;
		}
	}
};

const upsertSettlementAfterClose = async (
	params: {
		actorUserId: string;
		bucketDate: string;
		bucketId: string;
		employeeId: string;
		employeeName: string;
		orgId: string;
		totals: {
			totalCompanyLossPaise: number;
			totalDamaged: number;
			totalDispatched: number;
			totalRecoveryPaise: number;
			totalReturned: number;
			totalShort: number;
			totalSold: number;
		};
		warehouseId: string;
	},
	session: ClientSession
) => {
	// Aggregate sales directly by bucketId so overnight shifts (dispatch Day 1, sell Day 2) never drop cash/UPI
	const salesAgg = await Sale.aggregate<{
		cashPaise: number;
		workerUpiPaise: number;
	}>([
		{
			$match: {
				orgId: params.orgId,
				bucketId: params.bucketId,
			},
		},
		{
			$group: {
				_id: null,
				cashPaise: { $sum: "$cashPaise" },
				workerUpiPaise: { $sum: "$workerUpiPaise" },
			},
		},
	]).session(session);

	// Include pre-close CASH / WORKER_UPI udhar collections recorded from bucketDate through now
	const bucketDayStart = new Date(`${params.bucketDate}T00:00:00+05:30`);
	const handCollections = await CustomerLedger.find({
		orgId: params.orgId,
		warehouseId: params.warehouseId,
		employeeId: params.employeeId,
		type: "CREDIT_COLLECTION",
		paymentMode: { $in: ["CASH", "WORKER_UPI"] },
		createdAt: { $gte: bucketDayStart, $lte: new Date() },
	})
		.session(session)
		.lean();

	let collectedCashPaise = 0;
	let collectedWorkerUpiPaise = 0;
	for (const entry of handCollections) {
		const absAmt = Math.abs(entry.amountPaise);
		if (entry.paymentMode === "CASH") {
			collectedCashPaise += absAmt;
		} else {
			collectedWorkerUpiPaise += absAmt;
		}
	}

	const existingSettlement = await EmployeeSettlement.findOne({
		orgId: params.orgId,
		warehouseId: params.warehouseId,
		employeeId: params.employeeId,
		settlementDate: params.bucketDate,
	})
		.session(session)
		.lean();

	const cashDuePaise = salesAgg[0]?.cashPaise ?? 0;
	const workerUpiDuePaise = salesAgg[0]?.workerUpiPaise ?? 0;
	const creditCollectedCashPaise = Math.max(
		existingSettlement?.creditCollectedCashPaise ?? 0,
		collectedCashPaise
	);
	const creditCollectedWorkerUpiPaise = Math.max(
		existingSettlement?.creditCollectedWorkerUpiPaise ?? 0,
		collectedWorkerUpiPaise
	);
	const shortageRecoveryPaise =
		(existingSettlement?.shortageRecoveryPaise ?? 0) +
		params.totals.totalRecoveryPaise;
	const companyLossPaise =
		(existingSettlement?.companyLossPaise ?? 0) +
		params.totals.totalCompanyLossPaise;

	const expectedAmountPaise = computeExpectedSettlementPaise({
		cashDuePaise,
		workerUpiDuePaise,
		creditCollectedCashPaise,
		creditCollectedWorkerUpiPaise,
		shortageRecoveryPaise,
	});
	const totalSubmitted =
		(existingSettlement?.cashSubmittedPaise ?? 0) +
		(existingSettlement?.workerUpiSubmittedPaise ?? 0);

	await EmployeeSettlement.findOneAndUpdate(
		{
			orgId: params.orgId,
			warehouseId: params.warehouseId,
			employeeId: params.employeeId,
			settlementDate: params.bucketDate,
		},
		{
			$set: {
				employeeName: params.employeeName,
				qtyDispatched: params.totals.totalDispatched,
				qtySold: params.totals.totalSold,
				qtyReturned: params.totals.totalReturned,
				qtyDamaged: params.totals.totalDamaged,
				qtyShort: params.totals.totalShort,
				cashDuePaise,
				workerUpiDuePaise,
				creditCollectedCashPaise,
				creditCollectedWorkerUpiPaise,
				shortageRecoveryPaise,
				companyLossPaise,
				expectedAmountPaise,
				shortageAmountPaise: Math.max(0, expectedAmountPaise - totalSubmitted),
				status: deriveSettlementStatus(expectedAmountPaise, totalSubmitted),
			},
			$setOnInsert: {
				cashSubmittedPaise: 0,
				workerUpiSubmittedPaise: 0,
				createdBy: params.actorUserId,
			},
		},
		{ upsert: true, new: true, session }
	);
};

const runCloseBucketTx = async (
	orgId: string,
	actorUserId: string,
	bucketId: string,
	input: CloseBucketInput,
	session: ClientSession
) => {
	const bucket = await EmployeeBucket.findOne({ _id: bucketId, orgId })
		.session(session)
		.lean();
	if (!bucket) {
		throw new HTTPException(404, { message: "Employee bucket not found" });
	}
	if (bucket.status === "CLOSED") {
		return { isDuplicate: true };
	}

	const { incBucketFields, restoreByBatch, ledgerDocs, totals } =
		buildCloseMutations(
			orgId,
			actorUserId,
			{
				_id: bucket._id,
				warehouseId: bucket.warehouseId,
				items: bucket.items as BucketSlice[],
			},
			input
		);

	await restoreReturnedBatches(
		{
			orgId,
			actorUserId,
			bucketId: bucket._id,
			warehouseId: bucket.warehouseId,
			restoreByBatch,
			ledgerDocs,
			clientRequestId: input.clientRequestId,
			note: input.note,
		},
		session
	);

	if (ledgerDocs.length > 0) {
		await StockLedger.insertMany(ledgerDocs, { session });
	}

	await EmployeeBucket.updateOne(
		{ _id: bucket._id, orgId, status: "OPEN" },
		{
			$set: { status: "CLOSED", closedAt: new Date() },
			...(Object.keys(incBucketFields).length > 0
				? { $inc: incBucketFields }
				: {}),
		},
		{ session }
	);

	await upsertSettlementAfterClose(
		{
			orgId,
			actorUserId,
			warehouseId: bucket.warehouseId,
			employeeId: bucket.employeeId,
			employeeName: bucket.employeeName,
			bucketDate: bucket.bucketDate,
			bucketId: bucket._id,
			totals,
		},
		session
	);

	return { isDuplicate: false };
};

export const closeBucket = async (
	orgId: string,
	actorUserId: string,
	bucketId: string,
	input: CloseBucketInput
) => {
	const session = await mongoose.startSession();
	try {
		let isDuplicate = false;
		await session.withTransaction(async () => {
			const result = await runCloseBucketTx(
				orgId,
				actorUserId,
				bucketId,
				input,
				session
			);
			({ isDuplicate } = result);
		});

		const bucket = await getBucketById(orgId, bucketId);
		return { bucket, isDuplicate };
	} finally {
		await session.endSession();
	}
};
