import { mongoose } from "@godamse/db";
import { Customer } from "@godamse/db/models/customer.model";
import { CustomerBalance } from "@godamse/db/models/customer-balance.model";
import { CustomerLedger } from "@godamse/db/models/customer-ledger.model";
import { DailyEmployeeStats } from "@godamse/db/models/daily-employee-stats.model";
import { Employee } from "@godamse/db/models/employee.model";
import { EmployeeBucket } from "@godamse/db/models/employee-bucket.model";
import { EmployeeSettlement } from "@godamse/db/models/employee-settlement.model";
import { Expense } from "@godamse/db/models/expense.model";
import { Sale } from "@godamse/db/models/sale.model";
import { StockBatch } from "@godamse/db/models/stock-batch.model";
import { Warehouse } from "@godamse/db/models/warehouse.model";
import { getTodayDateKey } from "@godamse/utils";
import { HTTPException } from "hono/http-exception";
import type {
	DashboardRangeQuery,
	EmployeeDashboardQuery,
} from "../../schemas/operations.schema";
import { buildSaleSharePayload } from "../sales/billing.helper";
import { getPendingTransferDuesSummary } from "../transfers/transfer.service";

const buildDateMatch = (
	field: string,
	range: DashboardRangeQuery
): Record<string, unknown> => {
	if (!(range.fromDate || range.toDate)) {
		return {};
	}
	const cond: Record<string, string> = {};
	if (range.fromDate) {
		cond.$gte = range.fromDate;
	}
	if (range.toDate) {
		cond.$lte = range.toDate;
	}
	return { [field]: cond };
};

type SalesStatsAgg = {
	billCount: number;
	cgstPaise: number;
	cogsPaise: number;
	creditCollectedPaise: number;
	grossProfitPaise: number;
	qtySold: number;
	sgstPaise: number;
	taxableRevenuePaise: number;
	totalRevenuePaise: number;
};

const EMPTY_STATS: SalesStatsAgg = {
	taxableRevenuePaise: 0,
	totalRevenuePaise: 0,
	cgstPaise: 0,
	sgstPaise: 0,
	cogsPaise: 0,
	grossProfitPaise: 0,
	qtySold: 0,
	billCount: 0,
	creditCollectedPaise: 0,
};

export const getOrgDashboard = async (
	orgId: string,
	range: DashboardRangeQuery
) => {
	const statMatch = { orgId, ...buildDateMatch("statDate", range) };
	const expenseMatch = { orgId, ...buildDateMatch("expenseDate", range) };
	const settlementMatch = {
		orgId,
		...buildDateMatch("settlementDate", range),
	};

	const [
		warehouses,
		salesByWh,
		stockByWh,
		udharByWh,
		expensesByWh,
		lossesByWh,
		openBucketsCount,
		pendingSettlements,
		transferDues,
	] = await Promise.all([
		Warehouse.find({ orgId }).sort({ isActive: -1, name: 1 }).lean(),
		DailyEmployeeStats.aggregate<SalesStatsAgg & { _id: string }>([
			{ $match: statMatch },
			{
				$group: {
					_id: "$warehouseId",
					taxableRevenuePaise: { $sum: "$taxableRevenuePaise" },
					totalRevenuePaise: { $sum: "$totalRevenuePaise" },
					cgstPaise: { $sum: "$cgstPaise" },
					sgstPaise: { $sum: "$sgstPaise" },
					cogsPaise: { $sum: "$cogsPaise" },
					grossProfitPaise: { $sum: "$grossProfitPaise" },
					qtySold: { $sum: "$qtySold" },
					billCount: { $sum: "$billCount" },
					creditCollectedPaise: { $sum: "$creditCollectedPaise" },
				},
			},
		]),
		StockBatch.aggregate<{ _id: string; stockValuePaise: number }>([
			{ $match: { orgId, qtyRemaining: { $gt: 0 } } },
			{
				$group: {
					_id: "$warehouseId",
					stockValuePaise: {
						$sum: { $multiply: ["$qtyRemaining", "$unitCostPaise"] },
					},
				},
			},
		]),
		CustomerBalance.aggregate<{ _id: string; marketUdharPaise: number }>([
			{ $match: { orgId, balancePaise: { $gt: 0 } } },
			{
				$group: {
					_id: "$warehouseId",
					marketUdharPaise: { $sum: "$balancePaise" },
				},
			},
		]),
		Expense.aggregate<{ _id: string | null; amountPaise: number }>([
			{ $match: expenseMatch },
			{
				$group: { _id: "$warehouseId", amountPaise: { $sum: "$amountPaise" } },
			},
		]),
		EmployeeSettlement.aggregate<{ _id: string; companyLossPaise: number }>([
			{ $match: settlementMatch },
			{
				$group: {
					_id: "$warehouseId",
					companyLossPaise: { $sum: "$companyLossPaise" },
				},
			},
		]),
		EmployeeBucket.countDocuments({ orgId, status: "OPEN" }),
		EmployeeSettlement.countDocuments({
			orgId,
			status: { $in: ["PENDING", "PARTIAL"] },
		}),
		getPendingTransferDuesSummary(orgId),
	]);

	const salesMap = new Map(salesByWh.map((row) => [row._id, row]));
	const stockMap = new Map(
		stockByWh.map((row) => [row._id, row.stockValuePaise])
	);
	const udharMap = new Map(
		udharByWh.map((row) => [row._id, row.marketUdharPaise])
	);
	const expenseMap = new Map(
		expensesByWh.map((row) => [row._id ?? "__org__", row.amountPaise])
	);
	const lossMap = new Map(
		lossesByWh.map((row) => [row._id, row.companyLossPaise])
	);

	let taxableRevenuePaise = 0;
	let totalRevenuePaise = 0;
	let cgstPaise = 0;
	let sgstPaise = 0;
	let cogsPaise = 0;
	let grossProfitPaise = 0;
	let billCount = 0;
	let stockValuePaise = 0;
	let marketUdharPaise = 0;
	let totalLossPaise = 0;
	const orgWideExpensesPaise = expenseMap.get("__org__") ?? 0;
	let totalExpensesPaise = orgWideExpensesPaise;

	const warehouseComparison = warehouses.map((wh) => {
		const sales = salesMap.get(wh._id) ?? EMPTY_STATS;
		const whStockValue = stockMap.get(wh._id) ?? 0;
		const whUdhar = udharMap.get(wh._id) ?? 0;
		const whExpenses = expenseMap.get(wh._id) ?? 0;
		const whLoss = lossMap.get(wh._id) ?? 0;
		const whNetProfit = sales.grossProfitPaise - whExpenses - whLoss;

		taxableRevenuePaise += sales.taxableRevenuePaise;
		totalRevenuePaise += sales.totalRevenuePaise;
		cgstPaise += sales.cgstPaise;
		sgstPaise += sales.sgstPaise;
		cogsPaise += sales.cogsPaise;
		grossProfitPaise += sales.grossProfitPaise;
		billCount += sales.billCount;
		stockValuePaise += whStockValue;
		marketUdharPaise += whUdhar;
		totalExpensesPaise += whExpenses;
		totalLossPaise += whLoss;

		return {
			warehouseId: wh._id,
			name: wh.name,
			code: wh.code,
			isActive: wh.isActive,
			taxableRevenuePaise: sales.taxableRevenuePaise,
			totalRevenuePaise: sales.totalRevenuePaise,
			gstPaise: sales.cgstPaise + sales.sgstPaise,
			cogsPaise: sales.cogsPaise,
			grossProfitPaise: sales.grossProfitPaise,
			expensesPaise: whExpenses,
			companyLossPaise: whLoss,
			netProfitPaise: whNetProfit,
			stockValuePaise: whStockValue,
			marketUdharPaise: whUdhar,
			billCount: sales.billCount,
		};
	});

	return {
		range,
		kpis: {
			taxableRevenuePaise,
			totalRevenuePaise,
			cgstPaise,
			sgstPaise,
			totalGstPaise: cgstPaise + sgstPaise,
			cogsPaise,
			grossProfitPaise,
			expensesPaise: totalExpensesPaise,
			orgWideExpensesPaise,
			companyLossPaise: totalLossPaise,
			netProfitPaise: grossProfitPaise - totalExpensesPaise - totalLossPaise,
			stockValuePaise,
			marketUdharPaise,
			billCount,
			openBucketsCount,
			pendingSettlementsCount: pendingSettlements,
			pendingTransferDuePaise: transferDues.pendingAmountPaise,
			pendingTransferCount: transferDues.pendingCount,
		},
		warehouseComparison,
	};
};

export const getWarehouseDashboard = async (
	orgId: string,
	warehouseId: string,
	range: DashboardRangeQuery
) => {
	const warehouse = await Warehouse.findOne({ _id: warehouseId, orgId }).lean();
	if (!warehouse) {
		throw new HTTPException(404, { message: "Warehouse not found" });
	}

	const statMatch = {
		orgId,
		warehouseId,
		...buildDateMatch("statDate", range),
	};
	const expenseMatch = {
		orgId,
		warehouseId,
		...buildDateMatch("expenseDate", range),
	};
	const settlementMatch = {
		orgId,
		warehouseId,
		...buildDateMatch("settlementDate", range),
	};

	const [
		salesRow,
		stockRow,
		udharRow,
		expenseRow,
		lossRow,
		openBuckets,
		pendingSettlements,
	] = await Promise.all([
		DailyEmployeeStats.aggregate<SalesStatsAgg>([
			{ $match: statMatch },
			{
				$group: {
					_id: null,
					taxableRevenuePaise: { $sum: "$taxableRevenuePaise" },
					totalRevenuePaise: { $sum: "$totalRevenuePaise" },
					cgstPaise: { $sum: "$cgstPaise" },
					sgstPaise: { $sum: "$sgstPaise" },
					cogsPaise: { $sum: "$cogsPaise" },
					grossProfitPaise: { $sum: "$grossProfitPaise" },
					qtySold: { $sum: "$qtySold" },
					billCount: { $sum: "$billCount" },
					creditCollectedPaise: { $sum: "$creditCollectedPaise" },
				},
			},
		]),
		StockBatch.aggregate<{
			qtyRemaining: number;
			stockValuePaise: number;
		}>([
			{ $match: { orgId, warehouseId, qtyRemaining: { $gt: 0 } } },
			{
				$group: {
					_id: null,
					qtyRemaining: { $sum: "$qtyRemaining" },
					stockValuePaise: {
						$sum: { $multiply: ["$qtyRemaining", "$unitCostPaise"] },
					},
				},
			},
		]),
		CustomerBalance.aggregate<{ marketUdharPaise: number }>([
			{ $match: { orgId, warehouseId, balancePaise: { $gt: 0 } } },
			{
				$group: {
					_id: null,
					marketUdharPaise: { $sum: "$balancePaise" },
				},
			},
		]),
		Expense.aggregate<{ amountPaise: number }>([
			{ $match: expenseMatch },
			{ $group: { _id: null, amountPaise: { $sum: "$amountPaise" } } },
		]),
		EmployeeSettlement.aggregate<{
			companyLossPaise: number;
			qtyDamaged: number;
			qtyShort: number;
		}>([
			{ $match: settlementMatch },
			{
				$group: {
					_id: null,
					companyLossPaise: { $sum: "$companyLossPaise" },
					qtyDamaged: { $sum: "$qtyDamaged" },
					qtyShort: { $sum: "$qtyShort" },
				},
			},
		]),
		EmployeeBucket.find({ orgId, warehouseId, status: "OPEN" }).lean(),
		EmployeeSettlement.find({
			orgId,
			warehouseId,
			status: { $in: ["PENDING", "PARTIAL"] },
		})
			.sort({ settlementDate: -1 })
			.limit(20)
			.lean(),
	]);

	const sales = salesRow[0] ?? EMPTY_STATS;
	const expensesPaise = expenseRow[0]?.amountPaise ?? 0;
	const companyLossPaise = lossRow[0]?.companyLossPaise ?? 0;

	return {
		warehouse,
		range,
		kpis: {
			taxableRevenuePaise: sales.taxableRevenuePaise,
			totalRevenuePaise: sales.totalRevenuePaise,
			cgstPaise: sales.cgstPaise,
			sgstPaise: sales.sgstPaise,
			cogsPaise: sales.cogsPaise,
			grossProfitPaise: sales.grossProfitPaise,
			expensesPaise,
			companyLossPaise,
			netProfitPaise: sales.grossProfitPaise - expensesPaise - companyLossPaise,
			qtySold: sales.qtySold,
			billCount: sales.billCount,
			creditCollectedPaise: sales.creditCollectedPaise,
			stockQtyRemaining: stockRow[0]?.qtyRemaining ?? 0,
			stockValuePaise: stockRow[0]?.stockValuePaise ?? 0,
			marketUdharPaise: udharRow[0]?.marketUdharPaise ?? 0,
			qtyDamaged: lossRow[0]?.qtyDamaged ?? 0,
			qtyShort: lossRow[0]?.qtyShort ?? 0,
		},
		openBucketsCount: openBuckets.length,
		pendingSettlements,
	};
};

const isOrgAdminRole = async (
	orgId: string,
	userId: string
): Promise<boolean> => {
	const { db } = mongoose.connection;
	if (!db) {
		return false;
	}
	const member = await db
		.collection("member")
		.findOne({ organizationId: orgId, userId }, { projection: { role: 1 } });
	if (!member || typeof member.role !== "string") {
		return false;
	}
	return member.role === "owner" || member.role === "admin";
};

export const getEmployeeDashboard = async (
	orgId: string,
	actorUserId: string,
	query: EmployeeDashboardQuery
) => {
	const statDate = query.statDate ?? getTodayDateKey();
	const isAdmin = await isOrgAdminRole(orgId, actorUserId);

	const employee = query.employeeId
		? await Employee.findOne({ _id: query.employeeId, orgId }).lean()
		: await Employee.findOne({
				orgId,
				userId: actorUserId,
				isActive: true,
			}).lean();

	if (!employee) {
		throw new HTTPException(404, {
			message:
				"No linked employee profile found for this login. Link your login in Employees.",
		});
	}

	if (!isAdmin && employee.userId !== actorUserId) {
		throw new HTTPException(403, {
			message: "Workers can only view their own dashboard",
		});
	}

	const hideCostAndProfit = !isAdmin;

	const [openBucket, statsList, dueBalances, recentSales] = await Promise.all([
		EmployeeBucket.findOne({
			orgId,
			employeeId: employee._id,
			status: "OPEN",
		}).lean(),
		DailyEmployeeStats.find({
			orgId,
			employeeId: employee._id,
			statDate,
		}).lean(),
		CustomerBalance.find({
			orgId,
			assignedEmployeeId: employee._id,
			balancePaise: { $gt: 0 },
		})
			.sort({ balancePaise: -1 })
			.limit(100)
			.lean(),
		Sale.find({
			orgId,
			employeeId: employee._id,
		})
			.sort({ soldAt: -1 })
			.limit(20)
			.lean(),
	]);

	const customerIds = [...new Set(dueBalances.map((row) => row.customerId))];
	const customers = await Customer.find({
		orgId,
		_id: { $in: customerIds },
	}).lean();
	const customerMap = new Map(customers.map((doc) => [doc._id, doc]));

	const dayStart = new Date(`${statDate}T00:00:00+05:30`);
	const dayEnd = new Date(`${statDate}T23:59:59.999+05:30`);
	const todayHandCollections = await CustomerLedger.find({
		orgId,
		employeeId: employee._id,
		type: "CREDIT_COLLECTION",
		paymentMode: { $in: ["CASH", "WORKER_UPI"] },
		createdAt: { $gte: dayStart, $lte: dayEnd },
	}).lean();

	const handCollectedPaise = todayHandCollections.reduce(
		(sum, entry) => sum + Math.abs(entry.amountPaise),
		0
	);

	let totalRevenuePaise = 0;
	let cashPaise = 0;
	let workerUpiPaise = 0;
	let warehouseUpiPaise = 0;
	let creditPaise = 0;
	let creditCollectedPaise = 0;
	let billCount = 0;
	let qtySold = 0;

	for (const st of statsList) {
		totalRevenuePaise += st.totalRevenuePaise;
		cashPaise += st.cashPaise;
		workerUpiPaise += st.workerUpiPaise;
		warehouseUpiPaise += st.warehouseUpiPaise;
		creditPaise += st.creditPaise;
		creditCollectedPaise += st.creditCollectedPaise;
		billCount += st.billCount;
		qtySold += st.qtySold;
	}

	const bucketSummary = openBucket
		? {
				_id: openBucket._id,
				warehouseId: openBucket.warehouseId,
				bucketDate: openBucket.bucketDate,
				items: openBucket.items.map((item) => ({
					productId: item.productId,
					productName: item.productName,
					sku: item.sku,
					packUnit: item.packUnit,
					subUnit: item.subUnit ?? null,
					unitsPerPack: item.unitsPerPack ?? null,
					qtyDispatched: item.qtyDispatched,
					qtySold: item.qtySold,
					qtyRemaining:
						item.qtyDispatched -
						item.qtySold -
						item.qtyReturned -
						item.qtyDamaged -
						item.qtyShort,
				})),
			}
		: null;

	return {
		employee: {
			_id: employee._id,
			name: employee.name,
			phone: employee.phone ?? null,
		},
		statDate,
		hideCostAndProfit,
		openBucket: bucketSummary,
		today: {
			totalRevenuePaise,
			cashPaise,
			workerUpiPaise,
			warehouseUpiPaise,
			creditPaise,
			creditCollectedPaise,
			billCount,
			qtySold,
			dueToSubmitPaise: cashPaise + workerUpiPaise + handCollectedPaise,
		},
		marketUdhar: dueBalances.map((row) => ({
			_id: row._id,
			warehouseId: row.warehouseId,
			customerId: row.customerId,
			balancePaise: row.balancePaise,
			customer: customerMap.get(row.customerId) ?? null,
		})),
		recentBills: recentSales.map((sale) => ({
			_id: sale._id,
			billNo: sale.billNo,
			billToken: sale.billToken,
			saleDate: sale.saleDate,
			customerShopName: sale.customerShopName ?? "Walk-in",
			totalAmountPaise: sale.totalAmountPaise,
			creditPaise: sale.creditPaise,
			share: buildSaleSharePayload(sale),
			...(hideCostAndProfit
				? {}
				: {
						cogsPaise: sale.cogsPaise,
						grossProfitPaise: sale.grossProfitPaise,
					}),
		})),
	};
};
