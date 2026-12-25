import { getOrgId, getUserId, requireOrg } from "../lib/auth-middleware";
import { factory } from "../lib/factory";
import { apiCreated, apiPaginated, apiSuccess } from "../lib/response";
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
	const { items, total, page, limit } = await listCollections(orgId, query);
	return apiPaginated(items, { total, page, limit }, "Collections fetched");
});

export const createCollectionHandler = factory.defineHandler({
	json: createCollectionSchema,
})(requireOrg, async (c, { json }) => {
	const orgId = getOrgId(c);
	const userId = getUserId(c);
	const { collection, isDuplicate } = await recordCreditCollection(
		orgId,
		userId,
		json
	);
	if (isDuplicate) {
		return apiSuccess(collection, "Credit collection already recorded");
	}

	c.status(201);
	return apiCreated(collection, "Credit collection recorded");
});
