import { getOrgId, getUserId, requireOrg } from "../lib/auth-middleware";
import { factory } from "../lib/factory";
import { apiPaginated, apiSuccess } from "../lib/response";
import {
	assertOrgAdmin,
	assertWarehouseAccess,
} from "../modules/access/access.service";
import { previewFifoAllocations } from "../modules/inventory/fifo.helper";
import {
	getWarehouseStockSummary,
	listStockBatches,
	listStockLedgers,
} from "../modules/inventory/inventory.service";
import {
	fifoPreviewQuerySchema,
	listStockBatchesQuerySchema,
	listStockLedgersQuerySchema,
	listWarehouseStockQuerySchema,
	warehouseStockParamSchema,
} from "../schemas/inventory.schema";

export const getWarehouseStockHandler = factory.defineHandler({
	param: warehouseStockParamSchema,
	query: listWarehouseStockQuerySchema,
})(requireOrg, async (c, { param, query }) => {
	const orgId = getOrgId(c);
	const userId = getUserId(c);
	await assertWarehouseAccess(orgId, userId, param.warehouseId);
	const result = await getWarehouseStockSummary(
		orgId,
		param.warehouseId,
		query
	);
	return apiSuccess(result, "Warehouse stock fetched");
});

export const listStockBatchesHandler = factory.defineHandler({
	query: listStockBatchesQuerySchema,
})(requireOrg, async (c, { query }) => {
	const orgId = getOrgId(c);
	const userId = getUserId(c);
	if (query.warehouseId) {
		await assertWarehouseAccess(orgId, userId, query.warehouseId);
	} else {
		await assertOrgAdmin(orgId, userId);
	}
	const { items, total, page, limit } = await listStockBatches(orgId, query);
	return apiPaginated(items, { total, page, limit }, "Stock batches fetched");
});

export const listStockLedgersHandler = factory.defineHandler({
	query: listStockLedgersQuerySchema,
})(requireOrg, async (c, { query }) => {
	const orgId = getOrgId(c);
	const userId = getUserId(c);
	if (query.warehouseId) {
		await assertWarehouseAccess(orgId, userId, query.warehouseId);
	} else {
		await assertOrgAdmin(orgId, userId);
	}
	const { items, total, page, limit } = await listStockLedgers(orgId, query);
	return apiPaginated(items, { total, page, limit }, "Stock ledgers fetched");
});

export const getFifoPreviewHandler = factory.defineHandler({
	query: fifoPreviewQuerySchema,
})(requireOrg, async (c, { query }) => {
	const orgId = getOrgId(c);
	const userId = getUserId(c);
	await assertWarehouseAccess(orgId, userId, query.warehouseId);
	const preview = await previewFifoAllocations({
		orgId,
		warehouseId: query.warehouseId,
		productId: query.productId,
		qty: query.qty,
	});
	return apiSuccess(preview, "FIFO preview fetched");
});
