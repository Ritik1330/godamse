import type { ClientSession } from "@godamse/db";
import { mongoose } from "@godamse/db";
import { Customer } from "@godamse/db/models/customer.model";
import { CustomerBalance } from "@godamse/db/models/customer-balance.model";
import { CustomerLedger } from "@godamse/db/models/customer-ledger.model";
import { DailyEmployeeStats } from "@godamse/db/models/daily-employee-stats.model";
import { EmployeeBucket } from "@godamse/db/models/employee-bucket.model";
import { Sale } from "@godamse/db/models/sale.model";
import { Warehouse } from "@godamse/db/models/warehouse.model";
import { generateId, getTodayDateKey } from "@godamse/utils";
import { HTTPException } from "hono/http-exception";
import type {
	CreateSaleInput,
	ListSalesQuery,
} from "../../schemas/sales.schema";
import {
	buildSaleSharePayload,
	computeReverseGstLine,
	generateBillToken,
	generateNextBillNo,
} from "./billing.helper";

const isDuplicateKeyError = (error: unknown): boolean =>
	typeof error === "object" &&
	error !== null &&
	"code" in error &&
	error.code === 11_000;

type BucketItemSlice = {
	_id: string;
	cgstPercent: number;
	packUnit: string;
	productId: string;
	productName: string;
	purchasedAt: Date;
	qtyDamaged: number;
	qtyDispatched: number;
	qtyReturned: number;
	qtyShort: number;
	qtySold: number;
	sgstPercent: number;
	sku: string;
	sourceBatchId: string;
	subUnit?: string | null;
	unitCostPaise: number;
	unitsPerPack?: number | null;
};

type PaymentSplit = {
	cashPaise: number;
	creditPaise: number;
	totalPaidPaise: number;
	warehouseUpiPaise: number;
	workerUpiPaise: number;
};

const computePaymentSplit = (
	payments: Array<{ amountPaise: number; mode: string }>
): PaymentSplit => {
	let cashPaise = 0;
	let workerUpiPaise = 0;
	let warehouseUpiPaise = 0;
	let creditPaise = 0;

	for (const payment of payments) {
		if (payment.mode === "CASH") {
			cashPaise += payment.amountPaise;
		} else if (payment.mode === "WORKER_UPI") {
			workerUpiPaise += payment.amountPaise;
		} else if (payment.mode === "WAREHOUSE_UPI") {
			warehouseUpiPaise += payment.amountPaise;
		} else if (payment.mode === "CREDIT") {
			creditPaise += payment.amountPaise;
		}
	}

	return {
		cashPaise,
		workerUpiPaise,
		warehouseUpiPaise,
		creditPaise,
		totalPaidPaise:
			cashPaise + workerUpiPaise + warehouseUpiPaise + creditPaise,
	};
};

const getSortedCandidateIndices = (
	bucketItems: BucketItemSlice[],
	availableByIndex: Array<{ remaining: number }>,
	productId: string
): number[] => {
	const candidateIndices: number[] = [];
	for (let idx = 0; idx < bucketItems.length; idx += 1) {
		const bucketItem = bucketItems[idx];
		const avail = availableByIndex[idx];
		if (
			bucketItem &&
			avail &&
			bucketItem.productId === productId &&
			avail.remaining > 0
		) {
			candidateIndices.push(idx);
		}
	}

	candidateIndices.sort((a, b) => {
		const left = bucketItems[a];
		const right = bucketItems[b];
		if (!(left && right)) {
			return 0;
		}
		const timeDiff =
			new Date(left.purchasedAt).getTime() -
			new Date(right.purchasedAt).getTime();
		if (timeDiff !== 0) {
			return timeDiff;
		}
		return left.sourceBatchId.localeCompare(right.sourceBatchId);
	});

	return candidateIndices;
};

const allocateSingleSaleLine = (
	bucketItems: BucketItemSlice[],
	availableByIndex: Array<{ remaining: number }>,
	soldIncByIndex: Map<number, number>,
	reqLine: CreateSaleInput["items"][number]
) => {
	const candidateIndices = getSortedCandidateIndices(
		bucketItems,
		availableByIndex,
		reqLine.productId
	);
	const [firstIdx] = candidateIndices;
	const templateItem =
		firstIdx === undefined ? undefined : bucketItems[firstIdx];
	if (!templateItem) {
		throw new HTTPException(400, {
			message: `Product not available in active bucket: ${reqLine.productId}`,
		});
	}

	let needed = reqLine.qty;
	let lineCogsPaise = 0;
	const batchAllocations: Array<{
		bucketItemId: string;
		qty: number;
		sourceBatchId: string;
		unitCostPaise: number;
	}> = [];

	for (const idx of candidateIndices) {
		if (needed <= 0) {
			break;
		}
		const bucketItem = bucketItems[idx];
		const avail = availableByIndex[idx];
		if (!(bucketItem && avail && avail.remaining > 0)) {
			continue;
		}

		const take = Math.min(avail.remaining, needed);
		avail.remaining -= take;
		soldIncByIndex.set(idx, (soldIncByIndex.get(idx) ?? 0) + take);
		lineCogsPaise += take * bucketItem.unitCostPaise;
		needed -= take;

		batchAllocations.push({
			bucketItemId: bucketItem._id,
			sourceBatchId: bucketItem.sourceBatchId,
			qty: take,
			unitCostPaise: bucketItem.unitCostPaise,
		});
	}

	if (needed > 0) {
		throw new HTTPException(400, {
			message: `Insufficient bucket stock for ${templateItem.productName}. Short by ${needed} ${templateItem.packUnit}.`,
		});
	}

	const lineTotalPaise = reqLine.qty * reqLine.sellingPricePaise;
	const gst = computeReverseGstLine(
		lineTotalPaise,
		templateItem.cgstPercent,
		templateItem.sgstPercent
	);

	return {
		productId: templateItem.productId,
		productName: templateItem.productName,
		sku: templateItem.sku,
		packUnit: templateItem.packUnit,
		subUnit: templateItem.subUnit ?? null,
		unitsPerPack: templateItem.unitsPerPack ?? null,
		qty: reqLine.qty,
		sellingPricePaise: reqLine.sellingPricePaise,
		lineTotalPaise,
		cgstPercent: templateItem.cgstPercent,
		sgstPercent: templateItem.sgstPercent,
		taxablePaise: gst.taxablePaise,
		cgstPaise: gst.cgstPaise,
		sgstPaise: gst.sgstPaise,
		cogsPaise: lineCogsPaise,
		grossProfitPaise: gst.taxablePaise - lineCogsPaise,
		batchAllocations,
	};
};

const allocateSaleItemsFromBucket = (
	bucketItems: BucketItemSlice[],
	requestedItems: CreateSaleInput["items"]
) => {
	const availableByIndex = bucketItems.map((item) => ({
		remaining:
			item.qtyDispatched -
			item.qtySold -
			item.qtyReturned -
			item.qtyDamaged -
			item.qtyShort,
	}));
	const soldIncByIndex = new Map<number, number>();

	let taxableAmountPaise = 0;
	let cgstPaise = 0;
	let sgstPaise = 0;
	let totalAmountPaise = 0;
	let cogsPaise = 0;
	let totalQty = 0;

	const saleItems = requestedItems.map((reqLine) => {
		const lineItem = allocateSingleSaleLine(
			bucketItems,
			availableByIndex,
			soldIncByIndex,
			reqLine
		);
		taxableAmountPaise += lineItem.taxablePaise;
		cgstPaise += lineItem.cgstPaise;
		sgstPaise += lineItem.sgstPaise;
		totalAmountPaise += lineItem.lineTotalPaise;
		cogsPaise += lineItem.cogsPaise;
		totalQty += lineItem.qty;
		return lineItem;
	});

	return {
		saleItems,
		soldIncByIndex,
		totals: {
			taxableAmountPaise,
			cgstPaise,
			sgstPaise,
			totalAmountPaise,
			cogsPaise,
			grossProfitPaise: taxableAmountPaise - cogsPaise,
			totalQty,
		},
	};
};

const recordCreditSale = async (
	params: {
		actorUserId: string;
		billNo: string;
		clientRequestId?: string;
		creditPaise: number;
		customerId: string;
		employeeId: string;
		orgId: string;
		saleId: string;
		warehouseId: string;
	},
	session: ClientSession
) => {
	const updatedBalance = await CustomerBalance.findOneAndUpdate(
		{
			orgId: params.orgId,
			warehouseId: params.warehouseId,
			customerId: params.customerId,
		},
		{
			$inc: { balancePaise: params.creditPaise },
			$setOnInsert: { assignedEmployeeId: params.employeeId },
		},
		{ upsert: true, new: true, session }
	).lean();

	await CustomerLedger.create(
		[
			{
				orgId: params.orgId,
				warehouseId: params.warehouseId,
				customerId: params.customerId,
				employeeId: params.employeeId,
				type: "CREDIT_SALE",
				amountPaise: params.creditPaise,
				balanceAfterPaise: updatedBalance?.balancePaise ?? params.creditPaise,
				paymentMode: "CREDIT",
				refType: "SALE",
				refId: params.saleId,
				note: `Bill ${params.billNo}`,
				clientRequestId: params.clientRequestId
					? `${params.clientRequestId}:credit`
					: null,
				createdBy: params.actorUserId,
			},
		],
		{ session }
	);
};

const runCreateSaleTx = async (
	orgId: string,
	actorUserId: string,
	input: CreateSaleInput,
	session: ClientSession
): Promise<{ isDuplicate: boolean; saleId: string }> => {
	if (input.clientRequestId) {
		const existingInTx = await Sale.findOne({
			orgId,
			clientRequestId: input.clientRequestId,
		})
			.session(session)
			.lean();
		if (existingInTx) {
			return { saleId: existingInTx._id, isDuplicate: true };
		}
	}

	const bucket = await EmployeeBucket.findOne({
		_id: input.bucketId,
		orgId,
		status: "OPEN",
	})
		.session(session)
		.lean();
	if (!bucket) {
		throw new HTTPException(404, { message: "Open employee bucket not found" });
	}

	const warehouse = await Warehouse.findOne({
		_id: bucket.warehouseId,
		orgId,
	})
		.session(session)
		.lean();
	if (!warehouse) {
		throw new HTTPException(404, { message: "Warehouse not found" });
	}

	const paymentSplit = computePaymentSplit(input.payments);

	let customer: {
		_id: string;
		name: string;
		phone?: string | null;
		shopName: string;
	} | null = null;
	if (input.customerId) {
		customer = await Customer.findOne({
			_id: input.customerId,
			orgId,
			isActive: true,
		})
			.session(session)
			.lean();
		if (!customer) {
			throw new HTTPException(404, { message: "Active customer not found" });
		}
	}

	if (paymentSplit.creditPaise > 0 && !customer) {
		throw new HTTPException(400, {
			message: "Customer (shop) is required for CREDIT / udhar bills",
		});
	}

	const { saleItems, soldIncByIndex, totals } = allocateSaleItemsFromBucket(
		bucket.items as BucketItemSlice[],
		input.items
	);

	if (paymentSplit.totalPaidPaise !== totals.totalAmountPaise) {
		throw new HTTPException(400, {
			message: `Payment split (${paymentSplit.totalPaidPaise} paise) must equal bill total (${totals.totalAmountPaise} paise)`,
		});
	}

	const incFields: Record<string, number> = {};
	for (const [idx, qty] of soldIncByIndex.entries()) {
		incFields[`items.${idx}.qtySold`] = qty;
	}
	await EmployeeBucket.updateOne(
		{ _id: bucket._id, orgId, status: "OPEN" },
		{ $inc: incFields },
		{ session }
	);

	const now = new Date();
	const saleDate = getTodayDateKey();
	const billNo = await generateNextBillNo(orgId, saleDate, session);
	const billToken = generateBillToken();
	const saleId = generateId();

	await Sale.create(
		[
			{
				_id: saleId,
				orgId,
				warehouseId: bucket.warehouseId,
				warehouseName: warehouse.name,
				bucketId: bucket._id,
				employeeId: bucket.employeeId,
				employeeName: bucket.employeeName,
				customerId: customer?._id ?? null,
				customerShopName: customer?.shopName ?? null,
				customerName: customer?.name ?? null,
				customerPhone: customer?.phone ?? null,
				billNo,
				billToken,
				saleDate,
				soldAt: now,
				items: saleItems,
				payments: input.payments,
				taxableAmountPaise: totals.taxableAmountPaise,
				cgstPaise: totals.cgstPaise,
				sgstPaise: totals.sgstPaise,
				totalAmountPaise: totals.totalAmountPaise,
				cogsPaise: totals.cogsPaise,
				grossProfitPaise: totals.grossProfitPaise,
				cashPaise: paymentSplit.cashPaise,
				workerUpiPaise: paymentSplit.workerUpiPaise,
				warehouseUpiPaise: paymentSplit.warehouseUpiPaise,
				creditPaise: paymentSplit.creditPaise,
				totalQty: totals.totalQty,
				note: input.note || null,
				clientRequestId: input.clientRequestId || null,
				createdBy: actorUserId,
			},
		],
		{ session }
	);

	if (paymentSplit.creditPaise > 0 && customer) {
		await recordCreditSale(
			{
				orgId,
				warehouseId: bucket.warehouseId,
				customerId: customer._id,
				employeeId: bucket.employeeId,
				creditPaise: paymentSplit.creditPaise,
				billNo,
				saleId,
				clientRequestId: input.clientRequestId,
				actorUserId,
			},
			session
		);
	}

	await DailyEmployeeStats.findOneAndUpdate(
		{
			orgId,
			warehouseId: bucket.warehouseId,
			employeeId: bucket.employeeId,
			statDate: saleDate,
		},
		{
			$inc: {
				taxableRevenuePaise: totals.taxableAmountPaise,
				totalRevenuePaise: totals.totalAmountPaise,
				cgstPaise: totals.cgstPaise,
				sgstPaise: totals.sgstPaise,
				cogsPaise: totals.cogsPaise,
				grossProfitPaise: totals.grossProfitPaise,
				qtySold: totals.totalQty,
				billCount: 1,
				cashPaise: paymentSplit.cashPaise,
				workerUpiPaise: paymentSplit.workerUpiPaise,
				warehouseUpiPaise: paymentSplit.warehouseUpiPaise,
				creditPaise: paymentSplit.creditPaise,
			},
		},
		{ upsert: true, session }
	);

	return { saleId, isDuplicate: false };
};

const attachSharePayload = async (orgId: string, saleId: string) => {
	const sale = await Sale.findOne({ _id: saleId, orgId }).lean();
	if (!sale) {
		throw new HTTPException(404, { message: "Sale not found" });
	}
	return {
		...sale,
		share: buildSaleSharePayload(sale),
	};
};

export const createSale = async (
	orgId: string,
	actorUserId: string,
	input: CreateSaleInput
) => {
	if (input.clientRequestId) {
		const existing = await Sale.findOne({
			orgId,
			clientRequestId: input.clientRequestId,
		}).lean();
		if (existing) {
			const sale = await attachSharePayload(orgId, existing._id);
			return { sale, isDuplicate: true };
		}
	}

	const session = await mongoose.startSession();
	try {
		let saleId = "";
		let isDuplicate = false;

		await session.withTransaction(async () => {
			const result = await runCreateSaleTx(orgId, actorUserId, input, session);
			({ saleId, isDuplicate } = result);
		});

		const sale = await attachSharePayload(orgId, saleId);
		return { sale, isDuplicate };
	} catch (error) {
		if (input.clientRequestId && isDuplicateKeyError(error)) {
			const existing = await Sale.findOne({
				orgId,
				clientRequestId: input.clientRequestId,
			}).lean();
			if (existing) {
				const sale = await attachSharePayload(orgId, existing._id);
				return { sale, isDuplicate: true };
			}
		}

		throw error;
	} finally {
		await session.endSession();
	}
};

export const getSaleById = async (orgId: string, id: string) =>
	await attachSharePayload(orgId, id);

export const listSales = async (orgId: string, query: ListSalesQuery) => {
	const filter: Record<string, unknown> = { orgId };
	if (query.warehouseId) {
		filter.warehouseId = query.warehouseId;
	}
	if (query.employeeId) {
		filter.employeeId = query.employeeId;
	}
	if (query.customerId) {
		filter.customerId = query.customerId;
	}
	if (query.fromDate || query.toDate) {
		const dateRange: Record<string, string> = {};
		if (query.fromDate) {
			dateRange.$gte = query.fromDate;
		}
		if (query.toDate) {
			dateRange.$lte = query.toDate;
		}
		filter.saleDate = dateRange;
	}

	const skip = (query.page - 1) * query.limit;
	const [sales, total] = await Promise.all([
		Sale.find(filter)
			.sort({ soldAt: -1, _id: -1 })
			.skip(skip)
			.limit(query.limit)
			.lean(),
		Sale.countDocuments(filter),
	]);

	const items = sales.map((sale) => ({
		...sale,
		share: buildSaleSharePayload(sale),
	}));

	return { items, total, page: query.page, limit: query.limit };
};

export const getPublicInvoiceByToken = async (billToken: string) => {
	const sale = await Sale.findOne({ billToken }).lean();
	if (!sale) {
		throw new HTTPException(404, { message: "Invoice not found" });
	}

	const warehouse = await Warehouse.findOne({
		_id: sale.warehouseId,
		orgId: sale.orgId,
	})
		.select({ name: 1, code: 1, address: 1, phone: 1, upiId: 1 })
		.lean();

	return {
		billNo: sale.billNo,
		billToken: sale.billToken,
		saleDate: sale.saleDate,
		soldAt: sale.soldAt,
		warehouseName: warehouse?.name ?? sale.warehouseName,
		warehouseAddress: warehouse?.address ?? null,
		warehousePhone: warehouse?.phone ?? null,
		warehouseUpiId: warehouse?.upiId ?? null,
		employeeName: sale.employeeName,
		customerShopName: sale.customerShopName ?? null,
		customerName: sale.customerName ?? null,
		customerPhone: sale.customerPhone ?? null,
		items: sale.items.map((item) => ({
			productName: item.productName,
			sku: item.sku,
			packUnit: item.packUnit,
			subUnit: item.subUnit ?? null,
			unitsPerPack: item.unitsPerPack ?? null,
			qty: item.qty,
			sellingPricePaise: item.sellingPricePaise,
			lineTotalPaise: item.lineTotalPaise,
			cgstPercent: item.cgstPercent,
			sgstPercent: item.sgstPercent,
			taxablePaise: item.taxablePaise,
			cgstPaise: item.cgstPaise,
			sgstPaise: item.sgstPaise,
		})),
		payments: sale.payments,
		taxableAmountPaise: sale.taxableAmountPaise,
		cgstPaise: sale.cgstPaise,
		sgstPaise: sale.sgstPaise,
		totalAmountPaise: sale.totalAmountPaise,
		creditPaise: sale.creditPaise,
		note: sale.note ?? null,
		share: buildSaleSharePayload(sale),
	};
};
