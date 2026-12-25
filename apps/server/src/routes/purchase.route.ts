import {
	createPurchaseHandler,
	getPurchaseHandler,
	listPurchasesHandler,
} from "../controllers/purchase.controller";
import { factory } from "../lib/factory";

export const purchaseRoutes = factory
	.createApp()
	.get("/", listPurchasesHandler)
	.get("/:id", getPurchaseHandler)
	.post("/", createPurchaseHandler);
