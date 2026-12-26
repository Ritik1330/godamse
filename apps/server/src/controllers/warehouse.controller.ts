import { getOrgId, requireOrg, requireOrgAdmin } from "../lib/auth-middleware";
import { factory } from "../lib/factory";
import { apiCreated, apiPaginated, apiSuccess } from "../lib/response";
import {
	createWarehouse,
	deactivateWarehouse,
	getWarehouseById,
	listWarehouses,
	updateWarehouse,
} from "../modules/master-data/warehouse.service";
import {
	createWarehouseSchema,
	idParamSchema,
	listMasterQuerySchema,
	updateWarehouseSchema,
} from "../schemas/master-data.schema";

export const listWarehousesHandler = factory.defineHandler({
	query: listMasterQuerySchema,
})(requireOrg, async (c, { query }) => {
	const orgId = getOrgId(c);
	const { items, total, page, limit } = await listWarehouses(orgId, query);
	return apiPaginated(items, { total, page, limit }, "Warehouses fetched");
});

export const getWarehouseHandler = factory.defineHandler({
	param: idParamSchema,
})(requireOrg, async (c, { param }) => {
	const orgId = getOrgId(c);
	const warehouse = await getWarehouseById(orgId, param.id);
	return apiSuccess(warehouse, "Warehouse fetched");
});

export const createWarehouseHandler = factory.defineHandler({
	json: createWarehouseSchema,
})(requireOrgAdmin, async (c, { json }) => {
	const orgId = getOrgId(c);
	const warehouse = await createWarehouse(orgId, json);
	c.status(201);
	return apiCreated(warehouse, "Warehouse created");
});

export const updateWarehouseHandler = factory.defineHandler({
	param: idParamSchema,
	json: updateWarehouseSchema,
})(requireOrgAdmin, async (c, { param, json }) => {
	const orgId = getOrgId(c);
	const warehouse = await updateWarehouse(orgId, param.id, json);
	return apiSuccess(warehouse, "Warehouse updated");
});

export const deleteWarehouseHandler = factory.defineHandler({
	param: idParamSchema,
})(requireOrgAdmin, async (c, { param }) => {
	const orgId = getOrgId(c);
	const warehouse = await deactivateWarehouse(orgId, param.id);
	return apiSuccess(warehouse, "Warehouse deactivated");
});
