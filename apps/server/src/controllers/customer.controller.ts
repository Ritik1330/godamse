import { z } from "zod";
import { getOrgId, requireOrg } from "../lib/auth-middleware";
import { factory } from "../lib/factory";
import { apiCreated, apiPaginated, apiSuccess } from "../lib/response";
import {
	assignCustomerEmployee,
	createCustomer,
	deactivateCustomer,
	getCustomerById,
	getCustomerLedger,
	listCustomerBalances,
	listCustomers,
	updateCustomer,
} from "../modules/master-data/customer.service";
import {
	assignCustomerEmployeeSchema,
	createCustomerSchema,
	idParamSchema,
	listCustomerBalancesQuerySchema,
	listMasterQuerySchema,
	updateCustomerSchema,
} from "../schemas/master-data.schema";

export const listCustomersHandler = factory.defineHandler({
	query: listMasterQuerySchema,
})(requireOrg, async (c, { query }) => {
	const orgId = getOrgId(c);
	const { items, total, page, limit } = await listCustomers(orgId, query);
	return apiPaginated(items, { total, page, limit }, "Customers fetched");
});

export const getCustomerHandler = factory.defineHandler({
	param: idParamSchema,
})(requireOrg, async (c, { param }) => {
	const orgId = getOrgId(c);
	const customer = await getCustomerById(orgId, param.id);
	return apiSuccess(customer, "Customer fetched");
});

export const createCustomerHandler = factory.defineHandler({
	json: createCustomerSchema,
})(requireOrg, async (c, { json }) => {
	const orgId = getOrgId(c);
	const user = c.get("user");
	const customer = await createCustomer(orgId, json, user?.id);
	c.status(201);
	return apiCreated(customer, "Customer created");
});

export const updateCustomerHandler = factory.defineHandler({
	param: idParamSchema,
	json: updateCustomerSchema,
})(requireOrg, async (c, { param, json }) => {
	const orgId = getOrgId(c);
	const customer = await updateCustomer(orgId, param.id, json);
	return apiSuccess(customer, "Customer updated");
});

export const deleteCustomerHandler = factory.defineHandler({
	param: idParamSchema,
})(requireOrg, async (c, { param }) => {
	const orgId = getOrgId(c);
	const customer = await deactivateCustomer(orgId, param.id);
	return apiSuccess(customer, "Customer deactivated");
});

export const listCustomerBalancesHandler = factory.defineHandler({
	query: listCustomerBalancesQuerySchema,
})(requireOrg, async (c, { query }) => {
	const orgId = getOrgId(c);
	const { items, total, page, limit } = await listCustomerBalances(
		orgId,
		query
	);
	return apiPaginated(
		items,
		{ total, page, limit },
		"Customer balances fetched"
	);
});

export const assignCustomerEmployeeHandler = factory.defineHandler({
	param: idParamSchema,
	json: assignCustomerEmployeeSchema,
})(requireOrg, async (c, { param, json }) => {
	const orgId = getOrgId(c);
	const balance = await assignCustomerEmployee(orgId, param.id, json);
	return apiSuccess(balance, "Customer route employee updated");
});

const customerLedgerQuerySchema = z.object({
	warehouseId: z.string().trim().optional(),
});

export const getCustomerLedgerHandler = factory.defineHandler({
	param: idParamSchema,
	query: customerLedgerQuerySchema,
})(requireOrg, async (c, { param, query }) => {
	const orgId = getOrgId(c);
	const ledger = await getCustomerLedger(orgId, param.id, query.warehouseId);
	return apiSuccess(ledger, "Customer ledger fetched");
});
