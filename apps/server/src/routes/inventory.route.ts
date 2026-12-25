import {
	getFifoPreviewHandler,
	getWarehouseStockHandler,
	listStockBatchesHandler,
	listStockLedgersHandler,
} from "../controllers/inventory.controller";
import { factory } from "../lib/factory";

export const inventoryRoutes = factory
	.createApp()
	.get("/warehouse/:warehouseId/stock", getWarehouseStockHandler)
	.get("/batches", listStockBatchesHandler)
	.get("/fifo-preview", getFifoPreviewHandler)
	.get("/ledgers", listStockLedgersHandler);
