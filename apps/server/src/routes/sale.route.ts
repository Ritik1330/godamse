import {
	createSaleHandler,
	getSaleHandler,
	listSalesHandler,
} from "../controllers/sale.controller";
import { factory } from "../lib/factory";

export const saleRoutes = factory
	.createApp()
	.get("/", listSalesHandler)
	.get("/:id", getSaleHandler)
	.post("/", createSaleHandler);
