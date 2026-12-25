import { getOrgId, getUserId, requireOrgAdmin } from "../lib/auth-middleware";
import { factory } from "../lib/factory";
import { apiCreated, apiPaginated, apiSuccess } from "../lib/response";
import {
	createPurchase,
	getPurchaseById,
	listPurchases,
} from "../modules/inventory/inventory.service";
import {
	createPurchaseSchema,
	listPurchasesQuerySchema,
	purchaseIdParamSchema,
} from "../schemas/inventory.schema";

export const listPurchasesHandler = factory.defineHandler({
	query: listPurchasesQuerySchema,
})(requireOrgAdmin, async (c, { query }) => {
	const orgId = getOrgId(c);
	const { items, total, page, limit } = await listPurchases(orgId, query);
	return apiPaginated(items, { total, page, limit }, "Purchases fetched");
});

export const getPurchaseHandler = factory.defineHandler({
	param: purchaseIdParamSchema,
})(requireOrgAdmin, async (c, { param }) => {
	const orgId = getOrgId(c);
	const purchase = await getPurchaseById(orgId, param.id);
	return apiSuccess(purchase, "Purchase fetched");
});

export const createPurchaseHandler = factory.defineHandler({
	json: createPurchaseSchema,
})(requireOrgAdmin, async (c, { json }) => {
	const orgId = getOrgId(c);
	const userId = getUserId(c);
	const { purchase, isDuplicate } = await createPurchase(orgId, userId, json);
	if (isDuplicate) {
		return apiSuccess(purchase, "Purchase already recorded");
	}

	c.status(201);
	return apiCreated(purchase, "Purchase recorded");
});
