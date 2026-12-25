import { getPublicInvoiceHandler } from "../controllers/invoice.controller";
import { factory } from "../lib/factory";

export const invoiceRoutes = factory
	.createApp()
	.get("/:billToken", getPublicInvoiceHandler);
