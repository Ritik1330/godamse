import {
	createWarehouseHandler,
	deleteWarehouseHandler,
	getWarehouseHandler,
	listWarehousesHandler,
	updateWarehouseHandler,
} from "../controllers/warehouse.controller";
import { factory } from "../lib/factory";

export const warehouseRoutes = factory
	.createApp()
	.get("/", listWarehousesHandler)
	.get("/:id", getWarehouseHandler)
	.post("/", createWarehouseHandler)
	.patch("/:id", updateWarehouseHandler)
	.delete("/:id", deleteWarehouseHandler);
