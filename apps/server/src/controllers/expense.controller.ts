import { Expense } from "@godamse/db/models/expense.model";
import { HTTPException } from "hono/http-exception";
import { getOrgId, getUserId, requireOrg } from "../lib/auth-middleware";
import { factory } from "../lib/factory";
import { apiCreated, apiPaginated, apiSuccess } from "../lib/response";
import {
	assertOrgAdmin,
	assertWarehouseAccess,
} from "../modules/access/access.service";
import {
	createExpense,
	deleteExpense,
	listExpenses,
} from "../modules/expenses/expense.service";
import {
	createExpenseSchema,
	expenseIdParamSchema,
	listExpensesQuerySchema,
} from "../schemas/operations.schema";

export const listExpensesHandler = factory.defineHandler({
	query: listExpensesQuerySchema,
})(requireOrg, async (c, { query }) => {
	const orgId = getOrgId(c);
	const { items, total, page, limit } = await listExpenses(orgId, query);
	return apiPaginated(items, { total, page, limit }, "Expenses fetched");
});

export const createExpenseHandler = factory.defineHandler({
	json: createExpenseSchema,
})(requireOrg, async (c, { json }) => {
	const orgId = getOrgId(c);
	const userId = getUserId(c);
	if (json.warehouseId) {
		await assertWarehouseAccess(orgId, userId, json.warehouseId);
	} else {
		await assertOrgAdmin(orgId, userId);
	}
	const expense = await createExpense(orgId, userId, json);
	c.status(201);
	return apiCreated(expense, "Expense recorded");
});

export const deleteExpenseHandler = factory.defineHandler({
	param: expenseIdParamSchema,
})(requireOrg, async (c, { param }) => {
	const orgId = getOrgId(c);
	const userId = getUserId(c);
	const existing = await Expense.findOne({ _id: param.id, orgId })
		.select({ warehouseId: 1 })
		.lean();
	if (!existing) {
		throw new HTTPException(404, { message: "Expense not found" });
	}
	if (existing.warehouseId) {
		await assertWarehouseAccess(orgId, userId, existing.warehouseId);
	} else {
		await assertOrgAdmin(orgId, userId);
	}
	const deleted = await deleteExpense(orgId, param.id);
	return apiSuccess(deleted, "Expense deleted");
});
