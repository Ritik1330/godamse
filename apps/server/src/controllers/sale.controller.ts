import { getOrgId, getUserId, requireOrg } from "../lib/auth-middleware";
import { factory } from "../lib/factory";
import { apiCreated, apiPaginated, apiSuccess } from "../lib/response";
import {
	createSale,
	getSaleById,
	listSales,
} from "../modules/sales/sale.service";
import {
	createSaleSchema,
	listSalesQuerySchema,
	saleIdParamSchema,
} from "../schemas/sales.schema";

export const listSalesHandler = factory.defineHandler({
	query: listSalesQuerySchema,
})(requireOrg, async (c, { query }) => {
	const orgId = getOrgId(c);
	const { items, total, page, limit } = await listSales(orgId, query);
	return apiPaginated(items, { total, page, limit }, "Sales fetched");
});

export const getSaleHandler = factory.defineHandler({
	param: saleIdParamSchema,
})(requireOrg, async (c, { param }) => {
	const orgId = getOrgId(c);
	const sale = await getSaleById(orgId, param.id);
	return apiSuccess(sale, "Sale fetched");
});

export const createSaleHandler = factory.defineHandler({
	json: createSaleSchema,
})(requireOrg, async (c, { json }) => {
	const orgId = getOrgId(c);
	const userId = getUserId(c);
	const { sale, isDuplicate } = await createSale(orgId, userId, json);
	if (isDuplicate) {
		return apiSuccess(sale, "Sale already recorded");
	}

	c.status(201);
	return apiCreated(sale, "Sale recorded");
});
