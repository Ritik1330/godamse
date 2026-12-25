import { getOrgId, getUserId, requireOrg } from "../lib/auth-middleware";
import { factory } from "../lib/factory";
import { apiPaginated, apiSuccess } from "../lib/response";
import {
	listSettlements,
	reconcileSettlement,
	submitSettlement,
} from "../modules/settlements/settlement.service";
import {
	listSettlementsQuerySchema,
	reconcileSettlementSchema,
	settlementIdParamSchema,
	submitSettlementSchema,
} from "../schemas/operations.schema";

export const listSettlementsHandler = factory.defineHandler({
	query: listSettlementsQuerySchema,
})(requireOrg, async (c, { query }) => {
	const orgId = getOrgId(c);
	const { items, total, page, limit } = await listSettlements(orgId, query);
	return apiPaginated(items, { total, page, limit }, "Settlements fetched");
});

export const reconcileSettlementHandler = factory.defineHandler({
	json: reconcileSettlementSchema,
})(requireOrg, async (c, { json }) => {
	const orgId = getOrgId(c);
	const userId = getUserId(c);
	const settlement = await reconcileSettlement(orgId, userId, json);
	return apiSuccess(settlement, "Settlement reconciled");
});

export const submitSettlementHandler = factory.defineHandler({
	param: settlementIdParamSchema,
	json: submitSettlementSchema,
})(requireOrg, async (c, { param, json }) => {
	const orgId = getOrgId(c);
	const settlement = await submitSettlement(orgId, param.id, json);
	return apiSuccess(settlement, "Settlement submission recorded");
});
