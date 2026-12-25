import { getOrgId, getUserId, requireOrg } from "../lib/auth-middleware";
import { factory } from "../lib/factory";
import { apiCreated, apiPaginated, apiSuccess } from "../lib/response";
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
	const expense = await createExpense(orgId, userId, json);
	c.status(201);
	return apiCreated(expense, "Expense recorded");
});

export const deleteExpenseHandler = factory.defineHandler({
	param: expenseIdParamSchema,
})(requireOrg, async (c, { param }) => {
	const orgId = getOrgId(c);
	const deleted = await deleteExpense(orgId, param.id);
	return apiSuccess(deleted, "Expense deleted");
});
