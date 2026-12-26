import { EmployeeSettlement } from "@godamse/db/models/employee-settlement.model";
import { HTTPException } from "hono/http-exception";
import { getOrgId, getUserId, requireOrg } from "../lib/auth-middleware";
import { factory } from "../lib/factory";
import { apiPaginated, apiSuccess } from "../lib/response";
import { assertWarehouseAccess } from "../modules/access/access.service";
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
	await assertWarehouseAccess(orgId, userId, json.warehouseId);
	const settlement = await reconcileSettlement(orgId, userId, json);
	return apiSuccess(settlement, "Settlement reconciled");
});

export const submitSettlementHandler = factory.defineHandler({
	param: settlementIdParamSchema,
	json: submitSettlementSchema,
})(requireOrg, async (c, { param, json }) => {
	const orgId = getOrgId(c);
	const userId = getUserId(c);
	const existing = await EmployeeSettlement.findOne({
		_id: param.id,
		orgId,
	})
		.select({ warehouseId: 1 })
		.lean();
	if (!existing) {
		throw new HTTPException(404, { message: "Settlement not found" });
	}
	await assertWarehouseAccess(orgId, userId, existing.warehouseId);
	const settlement = await submitSettlement(orgId, param.id, json);
	return apiSuccess(settlement, "Settlement submission recorded");
});
