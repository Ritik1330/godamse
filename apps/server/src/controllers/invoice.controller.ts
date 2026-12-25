import { factory } from "../lib/factory";
import { apiSuccess } from "../lib/response";
import { getPublicInvoiceByToken } from "../modules/sales/sale.service";
import { billTokenParamSchema } from "../schemas/sales.schema";

export const getPublicInvoiceHandler = factory.defineHandler({
	param: billTokenParamSchema,
})(async (_c, { param }) => {
	const invoice = await getPublicInvoiceByToken(param.billToken);
	return apiSuccess(invoice, "Invoice fetched");
});
