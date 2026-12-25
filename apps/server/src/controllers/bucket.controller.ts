import { getOrgId, getUserId, requireOrg } from "../lib/auth-middleware";
import { factory } from "../lib/factory";
import { apiCreated, apiPaginated, apiSuccess } from "../lib/response";
import {
	dispatchBucket,
	getBucketById,
	listBuckets,
} from "../modules/buckets/bucket.service";
import {
	bucketIdParamSchema,
	dispatchBucketSchema,
	listBucketsQuerySchema,
} from "../schemas/sales.schema";

export const listBucketsHandler = factory.defineHandler({
	query: listBucketsQuerySchema,
})(requireOrg, async (c, { query }) => {
	const orgId = getOrgId(c);
	const { items, total, page, limit } = await listBuckets(orgId, query);
	return apiPaginated(items, { total, page, limit }, "Buckets fetched");
});

export const getBucketHandler = factory.defineHandler({
	param: bucketIdParamSchema,
})(requireOrg, async (c, { param }) => {
	const orgId = getOrgId(c);
	const bucket = await getBucketById(orgId, param.id);
	return apiSuccess(bucket, "Bucket fetched");
});

export const dispatchBucketHandler = factory.defineHandler({
	json: dispatchBucketSchema,
})(requireOrg, async (c, { json }) => {
	const orgId = getOrgId(c);
	const userId = getUserId(c);
	const { bucket, isDuplicate } = await dispatchBucket(orgId, userId, json);
	if (isDuplicate) {
		return apiSuccess(bucket, "Bucket already dispatched");
	}

	c.status(201);
	return apiCreated(bucket, "Morning bucket dispatched");
});
