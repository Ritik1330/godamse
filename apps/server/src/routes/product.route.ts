import {
	createProductHandler,
	deleteProductHandler,
	getProductHandler,
	listProductsHandler,
	updateProductHandler,
} from "../controllers/product.controller";
import { factory } from "../lib/factory";

export const productRoutes = factory
	.createApp()
	.get("/", listProductsHandler)
	.get("/:id", getProductHandler)
	.post("/", createProductHandler)
	.patch("/:id", updateProductHandler)
	.delete("/:id", deleteProductHandler);
