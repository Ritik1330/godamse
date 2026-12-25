import { getOrgId, getUserId, requireOrg } from "../lib/auth-middleware";
import { factory } from "../lib/factory";
import { apiSuccess } from "../lib/response";
import {
	getEmployeeDashboard,
	getOrgDashboard,
	getWarehouseDashboard,
} from "../modules/dashboards/dashboard.service";
import { warehouseStockParamSchema } from "../schemas/inventory.schema";
import {
	dashboardRangeQuerySchema,
	employeeDashboardQuerySchema,
} from "../schemas/operations.schema";

export const getOrgDashboardHandler = factory.defineHandler({
	query: dashboardRangeQuerySchema,
})(requireOrg, async (c, { query }) => {
	const orgId = getOrgId(c);
	const data = await getOrgDashboard(orgId, query);
	return apiSuccess(data, "Organization dashboard fetched");
});

export const getWarehouseDashboardHandler = factory.defineHandler({
	param: warehouseStockParamSchema,
	query: dashboardRangeQuerySchema,
})(requireOrg, async (c, { param, query }) => {
	const orgId = getOrgId(c);
	const data = await getWarehouseDashboard(orgId, param.warehouseId, query);
	return apiSuccess(data, "Warehouse dashboard fetched");
});

export const getEmployeeDashboardHandler = factory.defineHandler({
	query: employeeDashboardQuerySchema,
})(requireOrg, async (c, { query }) => {
	const orgId = getOrgId(c);
	const userId = getUserId(c);
	const data = await getEmployeeDashboard(orgId, userId, query);
	return apiSuccess(data, "Employee dashboard fetched");
});
