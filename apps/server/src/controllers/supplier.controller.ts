import { getOrgId, requireOrg, requireOrgAdmin } from "../lib/auth-middleware";
import { factory } from "../lib/factory";
import { apiCreated, apiPaginated, apiSuccess } from "../lib/response";
import {
	createSupplier,
	deactivateSupplier,
	getSupplierById,
	listSuppliers,
	updateSupplier,
} from "../modules/master-data/supplier.service";
import {
	createSupplierSchema,
	idParamSchema,
	listMasterQuerySchema,
	updateSupplierSchema,
} from "../schemas/master-data.schema";

export const listSuppliersHandler = factory.defineHandler({
	query: listMasterQuerySchema,
})(requireOrg, async (c, { query }) => {
	const orgId = getOrgId(c);
	const { items, total, page, limit } = await listSuppliers(orgId, query);
	return apiPaginated(items, { total, page, limit }, "Suppliers fetched");
});

export const getSupplierHandler = factory.defineHandler({
	param: idParamSchema,
})(requireOrg, async (c, { param }) => {
	const orgId = getOrgId(c);
	const supplier = await getSupplierById(orgId, param.id);
	return apiSuccess(supplier, "Supplier fetched");
});

export const createSupplierHandler = factory.defineHandler({
	json: createSupplierSchema,
})(requireOrgAdmin, async (c, { json }) => {
	const orgId = getOrgId(c);
	const supplier = await createSupplier(orgId, json);
	c.status(201);
	return apiCreated(supplier, "Supplier created");
});

export const updateSupplierHandler = factory.defineHandler({
	param: idParamSchema,
	json: updateSupplierSchema,
})(requireOrgAdmin, async (c, { param, json }) => {
	const orgId = getOrgId(c);
	const supplier = await updateSupplier(orgId, param.id, json);
	return apiSuccess(supplier, "Supplier updated");
});

export const deleteSupplierHandler = factory.defineHandler({
	param: idParamSchema,
})(requireOrgAdmin, async (c, { param }) => {
	const orgId = getOrgId(c);
	const supplier = await deactivateSupplier(orgId, param.id);
	return apiSuccess(supplier, "Supplier deactivated");
});
