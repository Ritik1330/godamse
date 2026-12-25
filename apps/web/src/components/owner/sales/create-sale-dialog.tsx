"use client";

import { Button } from "@godamse/ui/components/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@godamse/ui/components/dialog";
import { Input } from "@godamse/ui/components/input";
import { Label } from "@godamse/ui/components/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@godamse/ui/components/select";
import { formatPaiseToINR, rupeesToPaise } from "@godamse/utils";
import { PlusIcon, Trash2Icon, UserPlusIcon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { QuickAddCustomerDialog } from "@/components/owner/sales/quick-add-customer-dialog";
import { useCustomers } from "@/hooks/use-customers";
import { useCreateSale } from "@/hooks/use-sales";
import { ApiClientError } from "@/lib/api";
import type { CustomerRecord } from "@/services/customer.service";
import type {
	BucketProductSummary,
	EmployeeBucketRecord,
	SalePaymentMode,
	SaleRecord,
} from "@/services/sales.service";

type SaleLineDraft = {
	id: string;
	priceRupees: string;
	productId: string;
	qty: string;
};

type PaymentLineDraft = {
	amountRupees: string;
	id: string;
	mode: SalePaymentMode;
};

const PAYMENT_MODE_LABELS: Record<SalePaymentMode, string> = {
	CASH: "Cash (Worker Due)",
	WORKER_UPI: "Worker UPI (Worker Due)",
	WAREHOUSE_UPI: "Warehouse UPI (Direct)",
	CREDIT: "Credit / Udhar",
};

const makeId = (): string => crypto.randomUUID();

const getErrorMessage = (error: unknown): string =>
	error instanceof ApiClientError ? error.message : "Something went wrong";

const computeLinePreview = (
	line: SaleLineDraft,
	productMap: Map<string, BucketProductSummary>
) => {
	const qty = Number(line.qty);
	const price = Number(line.priceRupees);
	const product = line.productId ? productMap.get(line.productId) : undefined;
	if (
		!(
			product &&
			Number.isInteger(qty) &&
			qty > 0 &&
			Number.isFinite(price) &&
			price >= 0
		)
	) {
		return { taxablePaise: 0, cgstPaise: 0, sgstPaise: 0, totalPaise: 0 };
	}

	const totalPaise = qty * rupeesToPaise(price);
	const gstPercent = product.cgstPercent + product.sgstPercent;
	const taxablePaise = Math.round(totalPaise / (1 + gstPercent / 100));
	const totalGst = totalPaise - taxablePaise;
	const cgstPaise = Math.floor(totalGst / 2);
	const sgstPaise = totalGst - cgstPaise;
	return { taxablePaise, cgstPaise, sgstPaise, totalPaise };
};

const buildInitialPrice = (product?: BucketProductSummary): string => {
	if (!product || product.defaultSellingPricePaise === null) {
		return "";
	}
	return String(product.defaultSellingPricePaise / 100);
};

const parseSaleItems = (lines: SaleLineDraft[]) => {
	const parsed: Array<{
		productId: string;
		qty: number;
		sellingPricePaise: number;
	}> = [];
	for (const line of lines) {
		const qty = Number(line.qty);
		const price = Number(line.priceRupees);
		if (
			!(
				line.productId &&
				Number.isInteger(qty) &&
				qty > 0 &&
				Number.isFinite(price) &&
				price >= 0
			)
		) {
			return null;
		}
		parsed.push({
			productId: line.productId,
			qty,
			sellingPricePaise: rupeesToPaise(price),
		});
	}
	return parsed.length > 0 ? parsed : null;
};

const parseNonZeroPayments = (payments: PaymentLineDraft[]) => {
	const parsed: Array<{ amountPaise: number; mode: SalePaymentMode }> = [];
	for (const payment of payments) {
		const trimmed = payment.amountRupees.trim();
		if (!trimmed) {
			continue;
		}
		const amount = Number(trimmed);
		if (!(Number.isFinite(amount) && amount >= 0)) {
			return null;
		}
		if (amount > 0) {
			parsed.push({ mode: payment.mode, amountPaise: rupeesToPaise(amount) });
		}
	}
	return parsed;
};

const buildFinalPayments = (
	payments: PaymentLineDraft[],
	diffPaise: number,
	autoCredit: boolean
): Array<{ amountPaise: number; mode: SalePaymentMode }> | null => {
	const base = parseNonZeroPayments(payments);
	if (!base) {
		return null;
	}

	if (autoCredit && diffPaise > 0) {
		const existingCredit = base.find((entry) => entry.mode === "CREDIT");
		if (existingCredit) {
			existingCredit.amountPaise += diffPaise;
		} else {
			base.push({ mode: "CREDIT", amountPaise: diffPaise });
		}
	}

	return base.length > 0 ? base : null;
};

const renderPaymentSummary = (
	diffPaise: number,
	paymentSumPaise: number,
	hasCustomer: boolean
) => {
	if (diffPaise === 0) {
		return (
			<p className="text-muted-foreground text-right text-xs">
				Matched: {formatPaiseToINR(paymentSumPaise)}
			</p>
		);
	}
	if (diffPaise < 0) {
		return (
			<p className="text-destructive text-right text-xs font-medium">
				Overpaid by {formatPaiseToINR(Math.abs(diffPaise))}
			</p>
		);
	}
	return (
		<div className="bg-muted/60 flex flex-wrap items-center justify-between gap-2 rounded-lg border px-3 py-2 text-xs">
			<span className="font-medium">
				Auto Udhar (Credit): {formatPaiseToINR(diffPaise)}
			</span>
			<span className="text-muted-foreground">
				{hasCustomer
					? "Will be added to shop udhar automatically"
					: "Select a shop above to save as udhar"}
			</span>
		</div>
	);
};

type CreateSaleDialogProps = {
	bucket: EmployeeBucketRecord | null;
	onClose: () => void;
	onSaleCreated: (sale: SaleRecord) => void;
};

export function CreateSaleDialog({
	bucket,
	onClose,
	onSaleCreated,
}: CreateSaleDialogProps) {
	const availableProducts = (bucket?.productSummary ?? []).filter(
		(item) => item.qtyRemaining > 0
	);
	const productMap = new Map(
		availableProducts.map((item) => [item.productId, item])
	);

	const [clientRequestId, setClientRequestId] = useState(makeId);
	const [customerId, setCustomerId] = useState("__none__");
	const [isQuickAddOpen, setIsQuickAddOpen] = useState(false);
	const [lines, setLines] = useState<SaleLineDraft[]>([
		{ id: makeId(), productId: "", qty: "1", priceRupees: "" },
	]);
	const [payments, setPayments] = useState<PaymentLineDraft[]>([
		{ id: makeId(), mode: "CASH", amountRupees: "" },
	]);
	const [note, setNote] = useState("");

	const { data: customersData } = useCustomers({ limit: 100 }, Boolean(bucket));
	const customers = customersData?.data ?? [];
	const customerMap = new Map(
		customers.map((cust) => [cust._id, `${cust.shopName} (${cust.name})`])
	);
	const createSaleMutation = useCreateSale();

	const totals = lines.reduce(
		(acc, line) => {
			const preview = computeLinePreview(line, productMap);
			return {
				taxablePaise: acc.taxablePaise + preview.taxablePaise,
				cgstPaise: acc.cgstPaise + preview.cgstPaise,
				sgstPaise: acc.sgstPaise + preview.sgstPaise,
				totalPaise: acc.totalPaise + preview.totalPaise,
			};
		},
		{ taxablePaise: 0, cgstPaise: 0, sgstPaise: 0, totalPaise: 0 }
	);

	const paymentSumPaise = payments.reduce((sum, entry) => {
		const num = Number(entry.amountRupees);
		return Number.isFinite(num) && num > 0 ? sum + rupeesToPaise(num) : sum;
	}, 0);
	const diffPaise = totals.totalPaise - paymentSumPaise;

	const resetAndClose = () => {
		setClientRequestId(makeId());
		setCustomerId("__none__");
		setLines([{ id: makeId(), productId: "", qty: "1", priceRupees: "" }]);
		setPayments([{ id: makeId(), mode: "CASH", amountRupees: "" }]);
		setNote("");
		onClose();
	};

	const handleQuickAddCreated = (customer: CustomerRecord) => {
		setCustomerId(customer._id);
	};

	const handleFillRemaining = (paymentId: string) => {
		const otherPaise = payments
			.filter((entry) => entry.id !== paymentId)
			.reduce((sum, entry) => {
				const num = Number(entry.amountRupees);
				return Number.isFinite(num) && num > 0 ? sum + rupeesToPaise(num) : sum;
			}, 0);
		const remPaise = Math.max(0, totals.totalPaise - otherPaise);
		setPayments((prev) =>
			prev.map((entry) =>
				entry.id === paymentId
					? { ...entry, amountRupees: (remPaise / 100).toFixed(2) }
					: entry
			)
		);
	};

	const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		if (!bucket) {
			return;
		}

		const items = parseSaleItems(lines);
		if (!items) {
			toast.error("Check each product line (product, whole qty > 0, price)");
			return;
		}

		const finalPayments = buildFinalPayments(payments, diffPaise, true);
		if (!finalPayments) {
			toast.error("Enter valid payment amount(s) or select a shop for udhar");
			return;
		}

		if (diffPaise < 0) {
			toast.error("Paid amount cannot exceed bill total");
			return;
		}

		const hasCredit = finalPayments.some((p) => p.mode === "CREDIT");
		const resolvedCustomerId =
			customerId === "__none__" ? undefined : customerId;
		if (hasCredit && !resolvedCustomerId) {
			toast.error(
				"Select a shop (or click + Add New Shop) to put remaining amount on Udhar"
			);
			return;
		}

		try {
			const response = await createSaleMutation.mutateAsync({
				bucketId: bucket._id,
				customerId: resolvedCustomerId,
				items,
				payments: finalPayments,
				note: note.trim() || undefined,
				clientRequestId,
			});
			toast.success(`Bill ${response.data.billNo} created`);
			resetAndClose();
			onSaleCreated(response.data);
		} catch (error) {
			toast.error(getErrorMessage(error));
		}
	};

	const selectedCustomerLabel =
		customerId === "__none__"
			? "Walk-in / Cash Customer"
			: (customerMap.get(customerId) ?? "Selected Shop");

	return (
		<>
			<Dialog
				onOpenChange={(open) => {
					if (!open) {
						resetAndClose();
					}
				}}
				open={Boolean(bucket)}
			>
				<DialogContent className="max-h-[92vh] overflow-y-auto sm:max-w-3xl">
					<DialogHeader>
						<DialogTitle>New Final Sale — {bucket?.employeeName}</DialogTitle>
						<DialogDescription>
							Selling from {bucket?.warehouse?.name ?? bucket?.warehouseId}{" "}
							bucket. All prices are GST-inclusive.
						</DialogDescription>
					</DialogHeader>

					<form className="space-y-4" onSubmit={handleSubmit}>
						<div className="space-y-2">
							<div className="flex items-center justify-between gap-2">
								<Label htmlFor="sale-cust">Customer / Shop</Label>
								<Button
									onClick={() => setIsQuickAddOpen(true)}
									size="sm"
									type="button"
									variant="outline"
								>
									<UserPlusIcon className="mr-1.5 size-3.5" />
									Add New Shop
								</Button>
							</div>
							<Select
								onValueChange={(value) => setCustomerId(value ?? "__none__")}
								value={customerId}
							>
								<SelectTrigger className="w-full" id="sale-cust">
									<SelectValue placeholder="Walk-in / Cash Customer">
										{selectedCustomerLabel}
									</SelectValue>
								</SelectTrigger>
								<SelectContent>
									<SelectItem value="__none__">
										Walk-in / Cash Customer
									</SelectItem>
									{customers.map((cust) => (
										<SelectItem key={cust._id} value={cust._id}>
											{cust.shopName} ({cust.name})
										</SelectItem>
									))}
								</SelectContent>
							</Select>
						</div>

						<div className="space-y-2">
							<div className="flex items-center justify-between">
								<p className="text-sm font-medium">Items (from Open Bucket)</p>
								<Button
									onClick={() =>
										setLines((prev) => [
											...prev,
											{
												id: makeId(),
												productId: "",
												qty: "1",
												priceRupees: "",
											},
										])
									}
									size="sm"
									type="button"
									variant="outline"
								>
									<PlusIcon className="mr-1 size-3.5" />
									Add Item
								</Button>
							</div>
							{lines.map((line) => {
								const product = line.productId
									? productMap.get(line.productId)
									: undefined;
								const label = product
									? `${product.productName} (${product.qtyRemaining} ${product.packUnit} left)`
									: undefined;
								const preview = computeLinePreview(line, productMap);

								return (
									<div
										className="space-y-1 rounded-lg border p-3"
										key={line.id}
									>
										<div className="grid gap-2 sm:grid-cols-[1fr_90px_130px_auto]">
											<Select
												onValueChange={(value) => {
													if (!value) {
														return;
													}
													const selected = productMap.get(value);
													setLines((prev) =>
														prev.map((item) =>
															item.id === line.id
																? {
																		...item,
																		productId: value,
																		priceRupees: buildInitialPrice(selected),
																	}
																: item
														)
													);
												}}
												value={line.productId}
											>
												<SelectTrigger className="w-full">
													<SelectValue placeholder="Select product">
														{label}
													</SelectValue>
												</SelectTrigger>
												<SelectContent>
													{availableProducts.map((item) => (
														<SelectItem
															key={item.productId}
															value={item.productId}
														>
															{item.productName} ({item.qtyRemaining}{" "}
															{item.packUnit} left)
														</SelectItem>
													))}
												</SelectContent>
											</Select>
											<Input
												max={product?.qtyRemaining}
												min={1}
												onChange={(e) =>
													setLines((prev) =>
														prev.map((item) =>
															item.id === line.id
																? { ...item, qty: e.target.value }
																: item
														)
													)
												}
												placeholder="Qty"
												required
												step={1}
												type="number"
												value={line.qty}
											/>
											<Input
												min={0}
												onChange={(e) =>
													setLines((prev) =>
														prev.map((item) =>
															item.id === line.id
																? { ...item, priceRupees: e.target.value }
																: item
														)
													)
												}
												placeholder="Price ₹/pack"
												required
												step="0.01"
												type="number"
												value={line.priceRupees}
											/>
											<Button
												disabled={lines.length <= 1}
												onClick={() =>
													setLines((prev) =>
														prev.length > 1
															? prev.filter((item) => item.id !== line.id)
															: prev
													)
												}
												size="icon-sm"
												type="button"
												variant="ghost"
											>
												<Trash2Icon className="text-destructive size-4" />
											</Button>
										</div>
										{preview.totalPaise > 0 ? (
											<p className="text-muted-foreground text-xs">
												Line Total: {formatPaiseToINR(preview.totalPaise)} ·
												Taxable: {formatPaiseToINR(preview.taxablePaise)} ·
												CGST: {formatPaiseToINR(preview.cgstPaise)} · SGST:{" "}
												{formatPaiseToINR(preview.sgstPaise)}
											</p>
										) : null}
									</div>
								);
							})}
						</div>

						<div className="bg-muted/40 grid grid-cols-2 gap-2 rounded-lg border p-3 text-sm sm:grid-cols-4">
							<div>
								<p className="text-muted-foreground text-xs">Taxable</p>
								<p className="font-medium">
									{formatPaiseToINR(totals.taxablePaise)}
								</p>
							</div>
							<div>
								<p className="text-muted-foreground text-xs">CGST</p>
								<p className="font-medium">
									{formatPaiseToINR(totals.cgstPaise)}
								</p>
							</div>
							<div>
								<p className="text-muted-foreground text-xs">SGST</p>
								<p className="font-medium">
									{formatPaiseToINR(totals.sgstPaise)}
								</p>
							</div>
							<div>
								<p className="text-muted-foreground text-xs">Grand Total</p>
								<p className="text-base font-bold">
									{formatPaiseToINR(totals.totalPaise)}
								</p>
							</div>
						</div>

						<div className="space-y-2">
							<div className="flex items-center justify-between">
								<p className="text-sm font-medium">Split Payments</p>
								<Button
									onClick={() =>
										setPayments((prev) => [
											...prev,
											{ id: makeId(), mode: "CASH", amountRupees: "" },
										])
									}
									size="sm"
									type="button"
									variant="outline"
								>
									<PlusIcon className="mr-1 size-3.5" />
									Add Payment
								</Button>
							</div>
							{payments.map((payment) => (
								<div
									className="grid gap-2 sm:grid-cols-[1fr_140px_auto_auto]"
									key={payment.id}
								>
									<Select
										onValueChange={(value) => {
											if (!value) {
												return;
											}
											setPayments((prev) =>
												prev.map((item) =>
													item.id === payment.id
														? { ...item, mode: value as SalePaymentMode }
														: item
												)
											);
										}}
										value={payment.mode}
									>
										<SelectTrigger className="w-full">
											<SelectValue placeholder="Mode">
												{PAYMENT_MODE_LABELS[payment.mode]}
											</SelectValue>
										</SelectTrigger>
										<SelectContent>
											<SelectItem value="CASH">Cash (Worker Due)</SelectItem>
											<SelectItem value="WORKER_UPI">
												Worker UPI (Worker Due)
											</SelectItem>
											<SelectItem value="WAREHOUSE_UPI">
												Warehouse UPI (Direct)
											</SelectItem>
											<SelectItem value="CREDIT">Credit / Udhar</SelectItem>
										</SelectContent>
									</Select>
									<Input
										min={0}
										onChange={(e) =>
											setPayments((prev) =>
												prev.map((item) =>
													item.id === payment.id
														? { ...item, amountRupees: e.target.value }
														: item
												)
											)
										}
										placeholder="Paid ₹ (0 for full udhar)"
										step="0.01"
										type="number"
										value={payment.amountRupees}
									/>
									<Button
										onClick={() => handleFillRemaining(payment.id)}
										size="sm"
										type="button"
										variant="secondary"
									>
										Fill
									</Button>
									<Button
										disabled={payments.length <= 1}
										onClick={() =>
											setPayments((prev) =>
												prev.length > 1
													? prev.filter((item) => item.id !== payment.id)
													: prev
											)
										}
										size="icon-sm"
										type="button"
										variant="ghost"
									>
										<Trash2Icon className="text-destructive size-4" />
									</Button>
								</div>
							))}
							{renderPaymentSummary(
								diffPaise,
								paymentSumPaise,
								customerId !== "__none__"
							)}
						</div>

						<div className="space-y-1.5">
							<Label htmlFor="sale-note">Note (optional)</Label>
							<Input
								id="sale-note"
								onChange={(e) => setNote(e.target.value)}
								placeholder="Bill remark..."
								value={note}
							/>
						</div>

						<DialogFooter>
							<Button onClick={resetAndClose} type="button" variant="outline">
								Cancel
							</Button>
							<Button disabled={createSaleMutation.isPending} type="submit">
								{createSaleMutation.isPending
									? "Creating Bill..."
									: "Confirm Final Sale"}
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>

			{bucket ? (
				<QuickAddCustomerDialog
					employeeId={bucket.employeeId}
					onCreated={handleQuickAddCreated}
					onOpenChange={setIsQuickAddOpen}
					open={isQuickAddOpen}
					warehouseId={bucket.warehouseId}
				/>
			) : null}
		</>
	);
}
