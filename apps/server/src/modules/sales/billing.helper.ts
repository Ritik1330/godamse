import { randomBytes } from "node:crypto";
import type { ClientSession } from "@godamse/db";
import { Counter } from "@godamse/db/models/counter.model";
import { formatPaiseToINR } from "@godamse/utils";
import { ENV } from "../../env.server";

const BILL_TOKEN_BYTES = 18;
const NON_DIGITS_REGEX = /\D/gu;

export type ReverseGstBreakdown = {
	cgstPaise: number;
	sgstPaise: number;
	taxablePaise: number;
	totalGstPaise: number;
};

export const computeReverseGstLine = (
	lineTotalPaise: number,
	cgstPercent: number,
	sgstPercent: number
): ReverseGstBreakdown => {
	const totalGstPercent = cgstPercent + sgstPercent;
	const taxablePaise = Math.round(lineTotalPaise / (1 + totalGstPercent / 100));
	const totalGstPaise = lineTotalPaise - taxablePaise;
	const cgstPaise = Math.floor(totalGstPaise / 2);
	const sgstPaise = totalGstPaise - cgstPaise;

	return { taxablePaise, totalGstPaise, cgstPaise, sgstPaise };
};

export const generateBillToken = (): string =>
	randomBytes(BILL_TOKEN_BYTES).toString("base64url");

export const generateNextBillNo = async (
	orgId: string,
	saleDate: string,
	session: ClientSession
): Promise<string> => {
	const year = saleDate.slice(0, 4);
	const counter = await Counter.findOneAndUpdate(
		{ _id: `bill:${orgId}:${year}` },
		{ $inc: { seq: 1 } },
		{ upsert: true, new: true, session }
	).lean();

	const seq = counter?.seq ?? 1;
	return `INV-${year}-${String(seq).padStart(5, "0")}`;
};

type ShareSaleInput = {
	billNo: string;
	billToken: string;
	creditPaise: number;
	customerPhone?: string | null;
	customerShopName?: string | null;
	items: Array<{
		lineTotalPaise: number;
		packUnit: string;
		productName: string;
		qty: number;
		sellingPricePaise: number;
	}>;
	saleDate: string;
	totalAmountPaise: number;
	warehouseName: string;
};

const normalizeWhatsappPhone = (phone?: string | null): string => {
	if (!phone) {
		return "";
	}
	const digits = phone.replace(NON_DIGITS_REGEX, "");
	if (digits.length === 10) {
		return `91${digits}`;
	}
	return digits;
};

export const buildSaleSharePayload = (sale: ShareSaleInput) => {
	const invoiceUrl = `${ENV.CORS_ORIGIN}/i/${sale.billToken}`;
	const itemLines = sale.items.map(
		(item) =>
			`• ${item.productName}: ${item.qty} ${item.packUnit} × ${formatPaiseToINR(item.sellingPricePaise)} = ${formatPaiseToINR(item.lineTotalPaise)}`
	);

	const lines = [
		`*${sale.warehouseName}*`,
		`Bill: ${sale.billNo} (${sale.saleDate})`,
		sale.customerShopName ? `Shop: ${sale.customerShopName}` : null,
		"",
		...itemLines,
		"",
		`*Total: ${formatPaiseToINR(sale.totalAmountPaise)}*`,
		sale.creditPaise > 0
			? `Udhar (Credit): ${formatPaiseToINR(sale.creditPaise)}`
			: null,
		`Invoice: ${invoiceUrl}`,
	].filter((line): line is string => line !== null);

	const whatsappText = lines.join("\n");
	const phone = normalizeWhatsappPhone(sale.customerPhone);
	const whatsappUrl = phone
		? `https://wa.me/${phone}?text=${encodeURIComponent(whatsappText)}`
		: `https://wa.me/?text=${encodeURIComponent(whatsappText)}`;

	return {
		invoiceUrl,
		whatsappText,
		whatsappUrl,
	};
};
