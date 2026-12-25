import type { ClientSession } from "@godamse/db";
import { mongoose } from "@godamse/db";
import { Customer } from "@godamse/db/models/customer.model";
import { CustomerBalance } from "@godamse/db/models/customer-balance.model";
import { CustomerLedger } from "@godamse/db/models/customer-ledger.model";
import { DailyEmployeeStats } from "@godamse/db/models/daily-employee-stats.model";
import { Employee } from "@godamse/db/models/employee.model";
import { EmployeeSettlement } from "@godamse/db/models/employee-settlement.model";
import { Warehouse } from "@godamse/db/models/warehouse.model";
import { generateId, getTodayDateKey } from "@godamse/utils";
import { HTTPException } from "hono/http-exception";
import type {
	CreateCollectionInput,
	ListCollectionsQuery,
	ListSettlementsQuery,
	ReconcileSettlementInput,
	SubmitSettlementInput,
} from "../../schemas/operations.schema";

const isDuplicateKeyError = (error: unknown): boolean =>
	typeof error === "object" &&
	error !== null &&
	"code" in error &&
	error.code === 11_000;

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

const applyCollectionToEmployeeStats = async (
	params: {
		amountPaise: number;
		employeeId: string;
		orgId: string;
		paymentMode: CreateCollectionInput["paymentMode"];
		warehouseId: string;
	},
	session: ClientSession
) => {
	const today = getTodayDateKey();
	await DailyEmployeeStats.findOneAndUpdate(
		{
			orgId: params.orgId,
			warehouseId: params.warehouseId,
			employeeId: params.employeeId,
			statDate: today,
		},
		{ $inc: { creditCollectedPaise: params.amountPaise } },
		{ upsert: true, session }
	);

	if (params.paymentMode === "WAREHOUSE_UPI") {
		return;
	}

	const existingSettlement = await EmployeeSettlement.findOne({
		orgId: params.orgId,
		warehouseId: params.warehouseId,
		employeeId: params.employeeId,
		settlementDate: today,
	})
		.session(session)
		.lean();

	if (!existingSettlement) {
		return;
	}

	const incField =
		params.paymentMode === "CASH"
			? "creditCollectedCashPaise"
			: "creditCollectedWorkerUpiPaise";
	const nextExpected =
		existingSettlement.expectedAmountPaise + params.amountPaise;
	const submitted =
		existingSettlement.cashSubmittedPaise +
		existingSettlement.workerUpiSubmittedPaise;

	await EmployeeSettlement.updateOne(
		{ _id: existingSettlement._id, orgId: params.orgId },
		{
			$inc: {
				[incField]: params.amountPaise,
				expectedAmountPaise: params.amountPaise,
			},
			$set: {
				shortageAmountPaise: Math.max(0, nextExpected - submitted),
				status: deriveSettlementStatus(nextExpected, submitted),
			},
		},
		{ session }
	);
};

const runRecordCollectionTx = async (
	orgId: string,
	actorUserId: string,
	input: CreateCollectionInput,
	session: ClientSession
): Promise<{ isDuplicate: boolean; ledgerId: string }> => {
	if (input.clientRequestId) {
		const existing = await CustomerLedger.findOne({
			orgId,
			clientRequestId: input.clientRequestId,
		})
			.session(session)
			.lean();
		if (existing) {
			return { ledgerId: existing._id, isDuplicate: true };
		}
	}

	const warehouse = await Warehouse.findOne({
		_id: input.warehouseId,
		orgId,
	})
		.session(session)
		.lean();
	if (!warehouse) {
		throw new HTTPException(404, { message: "Warehouse not found" });
	}

	const customer = await Customer.findOne({
		_id: input.customerId,
		orgId,
	})
		.session(session)
		.lean();
	if (!customer) {
		throw new HTTPException(404, { message: "Customer not found" });
	}

	let employee = input.employeeId
		? await Employee.findOne({ _id: input.employeeId, orgId })
				.session(session)
				.lean()
		: await Employee.findOne({ orgId, userId: actorUserId, isActive: true })
				.session(session)
				.lean();

	if (!employee) {
		employee = null;
	}

	const balanceUpdate = await CustomerBalance.findOneAndUpdate(
		{
			orgId,
			warehouseId: input.warehouseId,
			customerId: input.customerId,
			balancePaise: { $gte: input.amountPaise },
		},
		{ $inc: { balancePaise: -input.amountPaise } },
		{ new: true, session }
	).lean();

	if (!balanceUpdate) {
		throw new HTTPException(400, {
			message: "Collection amount exceeds customer's pending udhar balance",
		});
	}

	const ledgerId = generateId();
	await CustomerLedger.create(
		[
			{
				_id: ledgerId,
				orgId,
				warehouseId: input.warehouseId,
				customerId: input.customerId,
				employeeId: employee?._id ?? null,
				type: "CREDIT_COLLECTION",
				amountPaise: -input.amountPaise,
				balanceAfterPaise: balanceUpdate.balancePaise,
				paymentMode: input.paymentMode,
				refType: "COLLECTION",
				refId: ledgerId,
				note: input.note || null,
				clientRequestId: input.clientRequestId || null,
				createdBy: actorUserId,
			},
		],
		{ session }
	);

	// Credit collections MUST NOT be counted in Revenue or Profit
	if (employee) {
		await applyCollectionToEmployeeStats(
			{
				orgId,
				warehouseId: input.warehouseId,
				employeeId: employee._id,
				amountPaise: input.amountPaise,
				paymentMode: input.paymentMode,
			},
			session
		);
	}

	return { ledgerId, isDuplicate: false };
};

export const recordCreditCollection = async (
	orgId: string,
	actorUserId: string,
	input: CreateCollectionInput
) => {
	const session = await mongoose.startSession();
	try {
		let ledgerId = "";
		let isDuplicate = false;

		await session.withTransaction(async () => {
			const result = await runRecordCollectionTx(
				orgId,
				actorUserId,
				input,
				session
			);
			({ ledgerId, isDuplicate } = result);
		});

		const entry = await CustomerLedger.findOne({
			_id: ledgerId,
			orgId,
		}).lean();
		return { collection: entry, isDuplicate };
	} catch (error) {
		if (input.clientRequestId && isDuplicateKeyError(error)) {
			const existing = await CustomerLedger.findOne({
				orgId,
				clientRequestId: input.clientRequestId,
			}).lean();
			if (existing) {
				return { collection: existing, isDuplicate: true };
			}
		}
		throw error;
	} finally {
		await session.endSession();
	}
};

export const listCollections = async (
	orgId: string,
	query: ListCollectionsQuery
) => {
	const filter: Record<string, unknown> = {
		orgId,
		type: "CREDIT_COLLECTION",
	};
	if (query.warehouseId) {
		filter.warehouseId = query.warehouseId;
	}
	if (query.customerId) {
		filter.customerId = query.customerId;
	}
	if (query.employeeId) {
		filter.employeeId = query.employeeId;
	}

	const skip = (query.page - 1) * query.limit;
	const [entries, total] = await Promise.all([
		CustomerLedger.find(filter)
			.sort({ createdAt: -1, _id: -1 })
			.skip(skip)
			.limit(query.limit)
			.lean(),
		CustomerLedger.countDocuments(filter),
	]);

	const customerIds = [...new Set(entries.map((doc) => doc.customerId))];
	const customers = await Customer.find({
		orgId,
		_id: { $in: customerIds },
	}).lean();
	const customerMap = new Map(customers.map((doc) => [doc._id, doc]));

	const items = entries.map((doc) => ({
		...doc,
		customer: customerMap.get(doc.customerId) ?? null,
	}));

	return { items, total, page: query.page, limit: query.limit };
};

export const reconcileSettlement = async (
	orgId: string,
	actorUserId: string,
	input: ReconcileSettlementInput
) => {
	const settlementDate = input.settlementDate ?? getTodayDateKey();
	const employee = await Employee.findOne({
		_id: input.employeeId,
		orgId,
	}).lean();
	if (!employee) {
		throw new HTTPException(404, { message: "Employee not found" });
	}

	const stats = await DailyEmployeeStats.findOne({
		orgId,
		warehouseId: input.warehouseId,
		employeeId: input.employeeId,
		statDate: settlementDate,
	}).lean();

	const dayStart = new Date(`${settlementDate}T00:00:00+05:30`);
	const dayEnd = new Date(`${settlementDate}T23:59:59.999+05:30`);
	const handCollections = await CustomerLedger.find({
		orgId,
		warehouseId: input.warehouseId,
		employeeId: input.employeeId,
		type: "CREDIT_COLLECTION",
		paymentMode: { $in: ["CASH", "WORKER_UPI"] },
		createdAt: { $gte: dayStart, $lte: dayEnd },
	}).lean();

	let creditCollectedCashPaise = 0;
	let creditCollectedWorkerUpiPaise = 0;
	for (const entry of handCollections) {
		const absAmt = Math.abs(entry.amountPaise);
		if (entry.paymentMode === "CASH") {
			creditCollectedCashPaise += absAmt;
		} else {
			creditCollectedWorkerUpiPaise += absAmt;
		}
	}

	const existing = await EmployeeSettlement.findOne({
		orgId,
		warehouseId: input.warehouseId,
		employeeId: input.employeeId,
		settlementDate,
	}).lean();

	const cashDuePaise = stats?.cashPaise ?? 0;
	const workerUpiDuePaise = stats?.workerUpiPaise ?? 0;
	const shortageRecoveryPaise = existing?.shortageRecoveryPaise ?? 0;
	const expectedAmountPaise =
		cashDuePaise +
		workerUpiDuePaise +
		creditCollectedCashPaise +
		creditCollectedWorkerUpiPaise +
		shortageRecoveryPaise;
	const submitted =
		(existing?.cashSubmittedPaise ?? 0) +
		(existing?.workerUpiSubmittedPaise ?? 0);

	return await EmployeeSettlement.findOneAndUpdate(
		{
			orgId,
			warehouseId: input.warehouseId,
			employeeId: input.employeeId,
			settlementDate,
		},
		{
			$set: {
				employeeName: employee.name,
				cashDuePaise,
				workerUpiDuePaise,
				creditCollectedCashPaise,
				creditCollectedWorkerUpiPaise,
				expectedAmountPaise,
				shortageAmountPaise: Math.max(0, expectedAmountPaise - submitted),
				status: deriveSettlementStatus(expectedAmountPaise, submitted),
			},
			$setOnInsert: {
				qtyDispatched: 0,
				qtySold: stats?.qtySold ?? 0,
				qtyReturned: 0,
				qtyDamaged: 0,
				qtyShort: 0,
				shortageRecoveryPaise: 0,
				companyLossPaise: 0,
				cashSubmittedPaise: 0,
				workerUpiSubmittedPaise: 0,
				createdBy: actorUserId,
			},
		},
		{ upsert: true, new: true }
	).lean();
};

export const submitSettlement = async (
	orgId: string,
	id: string,
	input: SubmitSettlementInput
) => {
	const settlement = await EmployeeSettlement.findOne({
		_id: id,
		orgId,
	}).lean();
	if (!settlement) {
		throw new HTTPException(404, { message: "Settlement not found" });
	}

	const nextCash = settlement.cashSubmittedPaise + input.cashSubmittedPaise;
	const nextUpi =
		settlement.workerUpiSubmittedPaise + input.workerUpiSubmittedPaise;
	const totalSubmitted = nextCash + nextUpi;
	const shortageAmountPaise = Math.max(
		0,
		settlement.expectedAmountPaise - totalSubmitted
	);
	const status = deriveSettlementStatus(
		settlement.expectedAmountPaise,
		totalSubmitted
	);

	return await EmployeeSettlement.findOneAndUpdate(
		{ _id: id, orgId },
		{
			$set: {
				cashSubmittedPaise: nextCash,
				workerUpiSubmittedPaise: nextUpi,
				shortageAmountPaise,
				status,
				utrNote: input.utrNote || settlement.utrNote,
				note: input.note || settlement.note,
				settledAt: status === "SETTLED" ? new Date() : settlement.settledAt,
			},
		},
		{ new: true }
	).lean();
};

export const listSettlements = async (
	orgId: string,
	query: ListSettlementsQuery
) => {
	const filter: Record<string, unknown> = { orgId };
	if (query.warehouseId) {
		filter.warehouseId = query.warehouseId;
	}
	if (query.employeeId) {
		filter.employeeId = query.employeeId;
	}
	if (query.status) {
		filter.status = query.status;
	}
	if (query.fromDate || query.toDate) {
		const dateRange: Record<string, string> = {};
		if (query.fromDate) {
			dateRange.$gte = query.fromDate;
		}
		if (query.toDate) {
			dateRange.$lte = query.toDate;
		}
		filter.settlementDate = dateRange;
	}

	const skip = (query.page - 1) * query.limit;
	const [settlements, total] = await Promise.all([
		EmployeeSettlement.find(filter)
			.sort({ settlementDate: -1, _id: -1 })
			.skip(skip)
			.limit(query.limit)
			.lean(),
		EmployeeSettlement.countDocuments(filter),
	]);

	const warehouseIds = [...new Set(settlements.map((doc) => doc.warehouseId))];
	const warehouses = await Warehouse.find({
		orgId,
		_id: { $in: warehouseIds },
	}).lean();
	const warehouseMap = new Map(warehouses.map((doc) => [doc._id, doc]));

	const items = settlements.map((doc) => ({
		...doc,
		warehouse: warehouseMap.get(doc.warehouseId) ?? null,
	}));

	return { items, total, page: query.page, limit: query.limit };
};
