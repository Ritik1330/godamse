import {
	createTransferHandler,
	getTransferHandler,
	getTransferSummaryHandler,
	listTransfersHandler,
	recordTransferPaymentHandler,
} from "../controllers/transfer.controller";
import { factory } from "../lib/factory";

export const transferRoutes = factory
	.createApp()
	.get("/summary", getTransferSummaryHandler)
	.get("/", listTransfersHandler)
	.get("/:id", getTransferHandler)
	.post("/", createTransferHandler)
	.post("/:id/payments", recordTransferPaymentHandler);
