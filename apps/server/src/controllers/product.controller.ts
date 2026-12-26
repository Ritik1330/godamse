import { getOrgId, requireOrg, requireOrgAdmin } from "../lib/auth-middleware";
import { factory } from "../lib/factory";
import { apiCreated, apiPaginated, apiSuccess } from "../lib/response";
import {
	createProduct,
	deactivateProduct,
	getProductById,
	listProducts,
	updateProduct,
} from "../modules/master-data/product.service";
import {
	createProductSchema,
	idParamSchema,
	listMasterQuerySchema,
	updateProductSchema,
} from "../schemas/master-data.schema";

export const listProductsHandler = factory.defineHandler({
	query: listMasterQuerySchema,
})(requireOrg, async (c, { query }) => {
	const orgId = getOrgId(c);
	const { items, total, page, limit } = await listProducts(orgId, query);
	return apiPaginated(items, { total, page, limit }, "Products fetched");
});

export const getProductHandler = factory.defineHandler({
	param: idParamSchema,
})(requireOrg, async (c, { param }) => {
	const orgId = getOrgId(c);
	const product = await getProductById(orgId, param.id);
	return apiSuccess(product, "Product fetched");
});

export const createProductHandler = factory.defineHandler({
	json: createProductSchema,
})(requireOrgAdmin, async (c, { json }) => {
	const orgId = getOrgId(c);
	const product = await createProduct(orgId, json);
	c.status(201);
	return apiCreated(product, "Product created");
});

export const updateProductHandler = factory.defineHandler({
	param: idParamSchema,
	json: updateProductSchema,
})(requireOrgAdmin, async (c, { param, json }) => {
	const orgId = getOrgId(c);
	const product = await updateProduct(orgId, param.id, json);
	return apiSuccess(product, "Product updated");
});

export const deleteProductHandler = factory.defineHandler({
	param: idParamSchema,
})(requireOrgAdmin, async (c, { param }) => {
	const orgId = getOrgId(c);
	const product = await deactivateProduct(orgId, param.id);
	return apiSuccess(product, "Product deactivated");
});
