import {
	listSettlementsHandler,
	reconcileSettlementHandler,
	submitSettlementHandler,
} from "../controllers/settlement.controller";
import { factory } from "../lib/factory";

export const settlementRoutes = factory
	.createApp()
	.get("/", listSettlementsHandler)
	.post("/reconcile", reconcileSettlementHandler)
	.post("/:id/submit", submitSettlementHandler);
