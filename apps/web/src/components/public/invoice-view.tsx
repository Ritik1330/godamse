"use client";

import { Button } from "@godamse/ui/components/button";
import {
	Card,
	CardContent,
	CardHeader,
	CardTitle,
} from "@godamse/ui/components/card";
import { Skeleton } from "@godamse/ui/components/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@godamse/ui/components/table";
import { formatPackQuantity, formatPaiseToINR } from "@godamse/utils";
import { MessageCircleIcon, PrinterIcon } from "lucide-react";
import { usePublicInvoice } from "@/hooks/use-sales";
import type { SalePaymentMode } from "@/services/sales.service";

const PAYMENT_LABELS: Record<SalePaymentMode, string> = {
	CASH: "Cash",
	WORKER_UPI: "UPI (Worker)",
	WAREHOUSE_UPI: "UPI (Store)",
	CREDIT: "Credit / Udhar",
};

type InvoiceViewProps = {
	billToken: string;
};

export default function InvoiceView({ billToken }: InvoiceViewProps) {
	const { data, isError, isPending } = usePublicInvoice(billToken);
	const invoice = data?.data;

	if (isPending) {
		return (
			<div className="mx-auto max-w-2xl p-6">
				<Skeleton className="h-96 w-full" />
			</div>
		);
	}

	if (isError || !invoice) {
		return (
			<div className="mx-auto max-w-md p-10 text-center">
				<h1 className="text-xl font-bold">Invoice not found</h1>
				<p className="text-muted-foreground mt-2 text-sm">
					This invoice link is invalid or unavailable.
				</p>
			</div>
		);
	}

	return (
		<div className="mx-auto max-w-2xl space-y-4 p-4 sm:p-6">
			<div className="flex flex-wrap items-center justify-end gap-2 print:hidden">
				<a
					href={invoice.share.whatsappUrl}
					rel="noopener noreferrer"
					target="_blank"
				>
					<Button size="sm" type="button" variant="outline">
						<MessageCircleIcon className="mr-1.5 size-4" />
						WhatsApp Share
					</Button>
				</a>
				<Button onClick={() => window.print()} size="sm" type="button">
					<PrinterIcon className="mr-1.5 size-4" />
					Print / Save PDF
				</Button>
			</div>

			<Card className="print:border-0 print:shadow-none">
				<CardHeader className="border-b">
					<div className="flex flex-wrap items-start justify-between gap-3">
						<div>
							<CardTitle className="text-xl">{invoice.warehouseName}</CardTitle>
							{invoice.warehouseAddress ? (
								<p className="text-muted-foreground text-xs">
									{invoice.warehouseAddress}
								</p>
							) : null}
							{invoice.warehousePhone ? (
								<p className="text-muted-foreground text-xs">
									Ph: {invoice.warehousePhone}
								</p>
							) : null}
						</div>
						<div className="text-right text-sm">
							<p className="font-bold">{invoice.billNo}</p>
							<p className="text-muted-foreground text-xs">
								Date: {invoice.saleDate}
							</p>
							<p className="text-muted-foreground text-xs">
								Staff: {invoice.employeeName}
							</p>
						</div>
					</div>
				</CardHeader>

				<CardContent className="space-y-4 pt-4">
					<div className="text-sm">
						<p className="text-muted-foreground text-xs">Billed To</p>
						<p className="font-medium">
							{invoice.customerShopName ?? "Walk-in Customer"}
						</p>
						{invoice.customerName ? (
							<p className="text-muted-foreground text-xs">
								{invoice.customerName}
								{invoice.customerPhone ? ` · ${invoice.customerPhone}` : ""}
							</p>
						) : null}
					</div>

					<Table>
						<TableHeader>
							<TableRow>
								<TableHead>Item</TableHead>
								<TableHead className="text-right">Qty</TableHead>
								<TableHead className="text-right">Rate</TableHead>
								<TableHead className="text-right">GST</TableHead>
								<TableHead className="text-right">Amount</TableHead>
							</TableRow>
						</TableHeader>
						<TableBody>
							{invoice.items.map((item) => (
								<TableRow key={item.sku}>
									<TableCell>
										<p className="font-medium">{item.productName}</p>
										<p className="text-muted-foreground text-xs">
											Taxable: {formatPaiseToINR(item.taxablePaise)}
										</p>
									</TableCell>
									<TableCell className="text-right">
										{formatPackQuantity(
											item.qty,
											item.packUnit,
											item.subUnit,
											item.unitsPerPack
										)}
									</TableCell>
									<TableCell className="text-right">
										{formatPaiseToINR(item.sellingPricePaise)}
									</TableCell>
									<TableCell className="text-right">
										{item.cgstPercent + item.sgstPercent}%
									</TableCell>
									<TableCell className="text-right font-medium">
										{formatPaiseToINR(item.lineTotalPaise)}
									</TableCell>
								</TableRow>
							))}
						</TableBody>
					</Table>

					<div className="ml-auto max-w-xs space-y-1 text-sm">
						<div className="flex justify-between">
							<span className="text-muted-foreground">Taxable Amount</span>
							<span>{formatPaiseToINR(invoice.taxableAmountPaise)}</span>
						</div>
						<div className="flex justify-between">
							<span className="text-muted-foreground">CGST</span>
							<span>{formatPaiseToINR(invoice.cgstPaise)}</span>
						</div>
						<div className="flex justify-between">
							<span className="text-muted-foreground">SGST</span>
							<span>{formatPaiseToINR(invoice.sgstPaise)}</span>
						</div>
						<div className="flex justify-between border-t pt-2 text-base font-bold">
							<span>Total (incl. GST)</span>
							<span>{formatPaiseToINR(invoice.totalAmountPaise)}</span>
						</div>
					</div>

					<div className="border-t pt-3 text-sm">
						<p className="text-muted-foreground mb-1 text-xs font-medium">
							Payment Summary
						</p>
						<div className="space-y-1">
							{invoice.payments.map((payment) => (
								<div
									className="flex justify-between"
									key={`${payment.mode}-${payment.amountPaise}-${payment.note ?? ""}`}
								>
									<span>{PAYMENT_LABELS[payment.mode]}</span>
									<span className="font-medium">
										{formatPaiseToINR(payment.amountPaise)}
									</span>
								</div>
							))}
						</div>
						{invoice.warehouseUpiId ? (
							<p className="text-muted-foreground mt-2 text-xs">
								Store UPI: {invoice.warehouseUpiId}
							</p>
						) : null}
					</div>
				</CardContent>
			</Card>
		</div>
	);
}
