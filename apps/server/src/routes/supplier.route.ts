import {
	createSupplierHandler,
	deleteSupplierHandler,
	getSupplierHandler,
	listSuppliersHandler,
	updateSupplierHandler,
} from "../controllers/supplier.controller";
import { factory } from "../lib/factory";

export const supplierRoutes = factory
	.createApp()
	.get("/", listSuppliersHandler)
	.get("/:id", getSupplierHandler)
	.post("/", createSupplierHandler)
	.patch("/:id", updateSupplierHandler)
	.delete("/:id", deleteSupplierHandler);
