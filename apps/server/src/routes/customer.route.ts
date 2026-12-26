import {
	assignCustomerEmployeeHandler,
	createCustomerHandler,
	deleteCustomerHandler,
	getCustomerHandler,
	getCustomerLedgerHandler,
	listCustomerBalancesHandler,
	listCustomersHandler,
	updateCustomerHandler,
} from "../controllers/customer.controller";
import { factory } from "../lib/factory";

export const customerRoutes = factory
	.createApp()
	.get("/balances", listCustomerBalancesHandler)
	.get("/", listCustomersHandler)
	.get("/:id/ledger", getCustomerLedgerHandler)
	.get("/:id", getCustomerHandler)
	.post("/", createCustomerHandler)
	.patch("/:id/assign-employee", assignCustomerEmployeeHandler)
	.patch("/:id", updateCustomerHandler)
	.delete("/:id", deleteCustomerHandler);
