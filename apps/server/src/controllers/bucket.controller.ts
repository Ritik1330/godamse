import { getOrgId, getUserId, requireOrg } from "../lib/auth-middleware";
import { factory } from "../lib/factory";
import { apiCreated, apiPaginated, apiSuccess } from "../lib/response";
import { assertWarehouseAccess } from "../modules/access/access.service";
import {
	dispatchBucket,
	getBucketById,
	listBuckets,
} from "../modules/buckets/bucket.service";
import { closeBucket } from "../modules/buckets/bucket-close.service";
import { closeBucketSchema } from "../schemas/operations.schema";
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
	await assertWarehouseAccess(orgId, userId, json.warehouseId);
	const { bucket, isDuplicate } = await dispatchBucket(orgId, userId, json);
	if (isDuplicate) {
		return apiSuccess(bucket, "Bucket already dispatched");
	}

	c.status(201);
	return apiCreated(bucket, "Morning bucket dispatched");
});

export const closeBucketHandler = factory.defineHandler({
	param: bucketIdParamSchema,
	json: closeBucketSchema,
})(requireOrg, async (c, { param, json }) => {
	const orgId = getOrgId(c);
	const userId = getUserId(c);
	const existing = await getBucketById(orgId, param.id);
	await assertWarehouseAccess(orgId, userId, existing.warehouseId);
	const { bucket, isDuplicate } = await closeBucket(
		orgId,
		userId,
		param.id,
		json
	);
	const message = isDuplicate
		? "Bucket already closed"
		: "Shift closed and stock reconciled";
	return apiSuccess(bucket, message);
});
