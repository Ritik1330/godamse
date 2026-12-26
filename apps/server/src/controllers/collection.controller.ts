import { HTTPException } from "hono/http-exception";
import { getOrgId, getUserId, requireOrg } from "../lib/auth-middleware";
import { factory } from "../lib/factory";
import { apiCreated, apiPaginated, apiSuccess } from "../lib/response";
import { getActorScope } from "../modules/access/access.service";
import {
	listCollections,
	recordCreditCollection,
} from "../modules/settlements/settlement.service";
import {
	createCollectionSchema,
	listCollectionsQuerySchema,
} from "../schemas/operations.schema";

export const listCollectionsHandler = factory.defineHandler({
	query: listCollectionsQuerySchema,
})(requireOrg, async (c, { query }) => {
	const orgId = getOrgId(c);
	const userId = getUserId(c);
	const scope = await getActorScope(orgId, userId);

	const canManageRequestedWarehouse =
		scope.isOwnerOrAdmin ||
		(Boolean(query.warehouseId) &&
			scope.managedWarehouseIds.includes(query.warehouseId ?? ""));

	if (canManageRequestedWarehouse) {
		const { items, total, page, limit } = await listCollections(orgId, query);
		return apiPaginated(items, { total, page, limit }, "Collections fetched");
	}

	if (!scope.employeeId) {
		throw new HTTPException(403, {
			message: "Not authorized to view collections",
		});
	}

	const { items, total, page, limit } = await listCollections(orgId, {
		...query,
		employeeId: scope.employeeId,
	});
	return apiPaginated(items, { total, page, limit }, "Collections fetched");
});

export const createCollectionHandler = factory.defineHandler({
	json: createCollectionSchema,
})(requireOrg, async (c, { json }) => {
	const orgId = getOrgId(c);
	const userId = getUserId(c);
	const scope = await getActorScope(orgId, userId);

	const canManageWarehouse =
		scope.isOwnerOrAdmin ||
		scope.managedWarehouseIds.includes(json.warehouseId);

	if (!canManageWarehouse) {
		if (!scope.employeeId) {
			throw new HTTPException(403, {
				message: "Link an employee profile before recording collections",
			});
		}
		if (json.employeeId && json.employeeId !== scope.employeeId) {
			throw new HTTPException(403, {
				message: "Workers can only record their own collections",
			});
		}
	}

	const resolvedInput = canManageWarehouse
		? json
		: { ...json, employeeId: scope.employeeId ?? undefined };

	const { collection, isDuplicate } = await recordCreditCollection(
		orgId,
		userId,
		resolvedInput
	);
	if (isDuplicate) {
		return apiSuccess(collection, "Credit collection already recorded");
	}

	c.status(201);
	return apiCreated(collection, "Credit collection recorded");
});
