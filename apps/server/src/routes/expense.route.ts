import {
	createExpenseHandler,
	deleteExpenseHandler,
	listExpensesHandler,
} from "../controllers/expense.controller";
import { factory } from "../lib/factory";

export const expenseRoutes = factory
	.createApp()
	.get("/", listExpensesHandler)
	.post("/", createExpenseHandler)
	.delete("/:id", deleteExpenseHandler);
