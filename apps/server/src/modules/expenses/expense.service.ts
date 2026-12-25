import { Expense } from "@godamse/db/models/expense.model";
import { Warehouse } from "@godamse/db/models/warehouse.model";
import { getTodayDateKey } from "@godamse/utils";
import { HTTPException } from "hono/http-exception";
import type {
	CreateExpenseInput,
	ListExpensesQuery,
} from "../../schemas/operations.schema";

export const createExpense = async (
	orgId: string,
	actorUserId: string,
	input: CreateExpenseInput
) => {
	if (input.warehouseId) {
		const warehouse = await Warehouse.findOne({
			_id: input.warehouseId,
			orgId,
		}).lean();
		if (!warehouse) {
			throw new HTTPException(404, { message: "Warehouse not found" });
		}
	}

	return await Expense.create({
		orgId,
		warehouseId: input.warehouseId ?? null,
		category: input.category,
		amountPaise: input.amountPaise,
		expenseDate: input.expenseDate ?? getTodayDateKey(),
		note: input.note || null,
		createdBy: actorUserId,
	});
};

export const listExpenses = async (orgId: string, query: ListExpensesQuery) => {
	const filter: Record<string, unknown> = { orgId };
	if (query.warehouseId) {
		filter.warehouseId =
			query.warehouseId === "__org__" ? null : query.warehouseId;
	}
	if (query.category) {
		filter.category = query.category;
	}
	if (query.fromDate || query.toDate) {
		const dateRange: Record<string, string> = {};
		if (query.fromDate) {
			dateRange.$gte = query.fromDate;
		}
		if (query.toDate) {
			dateRange.$lte = query.toDate;
		}
		filter.expenseDate = dateRange;
	}

	const skip = (query.page - 1) * query.limit;
	const [expenses, total] = await Promise.all([
		Expense.find(filter)
			.sort({ expenseDate: -1, _id: -1 })
			.skip(skip)
			.limit(query.limit)
			.lean(),
		Expense.countDocuments(filter),
	]);

	const warehouseIds = [
		...new Set(
			expenses
				.map((doc) => doc.warehouseId)
				.filter((id): id is string => typeof id === "string")
		),
	];
	const warehouses = await Warehouse.find({
		orgId,
		_id: { $in: warehouseIds },
	}).lean();
	const warehouseMap = new Map(warehouses.map((doc) => [doc._id, doc]));

	const items = expenses.map((doc) => ({
		...doc,
		warehouse: doc.warehouseId
			? (warehouseMap.get(doc.warehouseId) ?? null)
			: null,
	}));

	return { items, total, page: query.page, limit: query.limit };
};

export const deleteExpense = async (orgId: string, id: string) => {
	const deleted = await Expense.findOneAndDelete({ _id: id, orgId }).lean();
	if (!deleted) {
		throw new HTTPException(404, { message: "Expense not found" });
	}
	return deleted;
};
