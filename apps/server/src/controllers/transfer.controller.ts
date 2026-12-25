import {
	getOrgId,
	getUserId,
	requireOrg,
	requireOrgAdmin,
} from "../lib/auth-middleware";
import { factory } from "../lib/factory";
import { apiCreated, apiPaginated, apiSuccess } from "../lib/response";
import {
	createWarehouseTransfer,
	getPendingTransferDuesSummary,
	getWarehouseTransferById,
	listWarehouseTransfers,
	recordTransferPayment,
} from "../modules/transfers/transfer.service";
import {
	createTransferSchema,
	listTransfersQuerySchema,
	recordTransferPaymentSchema,
	transferIdParamSchema,
} from "../schemas/transfer.schema";

export const listTransfersHandler = factory.defineHandler({
	query: listTransfersQuerySchema,
})(requireOrg, async (c, { query }) => {
	const orgId = getOrgId(c);
	const { items, total, page, limit } = await listWarehouseTransfers(
		orgId,
		query
	);
	return apiPaginated(
		items,
		{ total, page, limit },
		"Warehouse transfers fetched"
	);
});

export const getTransferSummaryHandler = factory.defineHandler({})(
	requireOrg,
	async (c) => {
		const orgId = getOrgId(c);
		const summary = await getPendingTransferDuesSummary(orgId);
		return apiSuccess(summary, "Transfer dues summary fetched");
	}
);

export const getTransferHandler = factory.defineHandler({
	param: transferIdParamSchema,
})(requireOrg, async (c, { param }) => {
	const orgId = getOrgId(c);
	const transfer = await getWarehouseTransferById(orgId, param.id);
	return apiSuccess(transfer, "Warehouse transfer fetched");
});

export const createTransferHandler = factory.defineHandler({
	json: createTransferSchema,
})(requireOrgAdmin, async (c, { json }) => {
	const orgId = getOrgId(c);
	const userId = getUserId(c);
	const { transfer, isDuplicate } = await createWarehouseTransfer(
		orgId,
		userId,
		json
	);
	if (isDuplicate) {
		return apiSuccess(transfer, "Warehouse transfer already recorded");
	}

	c.status(201);
	return apiCreated(transfer, "Warehouse transfer recorded");
});

export const recordTransferPaymentHandler = factory.defineHandler({
	param: transferIdParamSchema,
	json: recordTransferPaymentSchema,
})(requireOrgAdmin, async (c, { param, json }) => {
	const orgId = getOrgId(c);
	const userId = getUserId(c);
	const { transfer, isDuplicate } = await recordTransferPayment(
		orgId,
		userId,
		param.id,
		json
	);
	const message = isDuplicate
		? "Transfer payment already recorded"
		: "Transfer payment recorded";
	return apiSuccess(transfer, message);
});
