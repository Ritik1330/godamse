import {
	getEmployeeDashboardHandler,
	getOrgDashboardHandler,
	getWarehouseDashboardHandler,
} from "../controllers/dashboard.controller";
import { factory } from "../lib/factory";

export const dashboardRoutes = factory
	.createApp()
	.get("/org", getOrgDashboardHandler)
	.get("/warehouse/:warehouseId", getWarehouseDashboardHandler)
	.get("/employee", getEmployeeDashboardHandler);
