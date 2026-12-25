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
import { rupeesToPaise } from "@godamse/utils";
import { useState } from "react";
import { toast } from "sonner";
import { useCloseBucket } from "@/hooks/use-operations";
import { ApiClientError } from "@/lib/api";
import type { DispositionType } from "@/services/operations.service";
import type { EmployeeBucketRecord } from "@/services/sales.service";

type CloseLineState = {
	damagedQty: string;
	disposition: DispositionType;
	recoveryRupees: string;
	returnedQty: string;
	shortQty: string;
};

const DISPOSITION_LABELS: Record<DispositionType, string> = {
	COMPANY_LOSS: "Company Loss",
	WORKER_RECOVERY: "Worker Recovery",
	SPLIT: "Split Loss / Recovery",
};

const getErrorMessage = (error: unknown): string =>
	error instanceof ApiClientError ? error.message : "Something went wrong";

type CloseBucketDialogProps = {
	bucket: EmployeeBucketRecord | null;
	onClose: () => void;
};

const getLineNumbers = (state: CloseLineState) => {
	const returned = Number(state.returnedQty) || 0;
	const damaged = Number(state.damagedQty) || 0;
	const short = Number(state.shortQty) || 0;
	return { returned, damaged, short, total: returned + damaged + short };
};

const getBalanceHint = (accounted: number, remaining: number) => {
	const diff = remaining - accounted;
	if (diff === 0) {
		return (
			<p className="text-muted-foreground text-xs">
				Balanced: {accounted} / {remaining}
			</p>
		);
	}
	if (diff > 0) {
		return (
			<p className="text-destructive text-xs font-medium">
				Unaccounted: {diff} (assign to Returned, Damaged, or Short)
			</p>
		);
	}
	return (
		<p className="text-destructive text-xs font-medium">
			Exceeds remaining by {Math.abs(diff)} ({accounted} / {remaining})
		</p>
	);
};

export function CloseBucketDialog({ bucket, onClose }: CloseBucketDialogProps) {
	const [lineEdits, setLineEdits] = useState<Record<string, CloseLineState>>(
		{}
	);
	const [note, setNote] = useState("");
	const closeMutation = useCloseBucket();

	const getLineState = (
		productId: string,
		defaultReturned: number
	): CloseLineState =>
		lineEdits[productId] ?? {
			returnedQty: String(defaultReturned),
			damagedQty: "0",
			shortQty: "0",
			disposition: "COMPANY_LOSS",
			recoveryRupees: "0",
		};

	const patchLine = (
		productId: string,
		defaultReturned: number,
		patch: Partial<CloseLineState>
	) => {
		const current = getLineState(productId, defaultReturned);
		const next = { ...current, ...patch };

		// Auto-recalculate Returned when Damaged or Short changes
		if (
			(patch.damagedQty !== undefined || patch.shortQty !== undefined) &&
			patch.returnedQty === undefined
		) {
			const damaged = Math.max(0, Number(next.damagedQty) || 0);
			const short = Math.max(0, Number(next.shortQty) || 0);
			next.returnedQty = String(Math.max(0, defaultReturned - damaged - short));
		}

		setLineEdits((prev) => ({
			...prev,
			[productId]: next,
		}));
	};

	const resetAndClose = () => {
		setLineEdits({});
		setNote("");
		onClose();
	};

	const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		if (!bucket) {
			return;
		}

		for (const item of bucket.productSummary) {
			const state = getLineState(item.productId, item.qtyRemaining);
			const counts = getLineNumbers(state);
			if (counts.total !== item.qtyRemaining) {
				toast.error(
					`${item.productName}: Returned + Damaged + Short (${counts.total}) must equal remaining (${item.qtyRemaining})`
				);
				return;
			}
		}

		const items = bucket.productSummary.map((item) => {
			const state = getLineState(item.productId, item.qtyRemaining);
			return {
				productId: item.productId,
				returnedQty: Number(state.returnedQty) || 0,
				damagedQty: Number(state.damagedQty) || 0,
				shortQty: Number(state.shortQty) || 0,
				disposition: state.disposition,
				recoveryAmountPaise: rupeesToPaise(Number(state.recoveryRupees) || 0),
			};
		});

		try {
			await closeMutation.mutateAsync({
				bucketId: bucket._id,
				payload: {
					items,
					note: note.trim() || undefined,
					clientRequestId: crypto.randomUUID(),
				},
			});
			toast.success("Shift closed — unsold stock restored to original batches");
			resetAndClose();
		} catch (error) {
			toast.error(getErrorMessage(error));
		}
	};

	return (
		<Dialog
			onOpenChange={(open) => {
				if (!open) {
					resetAndClose();
				}
			}}
			open={Boolean(bucket)}
		>
			<DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-2xl">
				<DialogHeader>
					<DialogTitle>Close Shift — {bucket?.employeeName}</DialogTitle>
					<DialogDescription>
						Returned qty restores straight back to original FIFO batch. Damaged
						/ Short units do not return to warehouse stock.
					</DialogDescription>
				</DialogHeader>
				<form className="space-y-4" onSubmit={handleSubmit}>
					<div className="space-y-3">
						{(bucket?.productSummary ?? []).map((item) => {
							const state = getLineState(item.productId, item.qtyRemaining);
							const counts = getLineNumbers(state);
							const lossQty = counts.damaged + counts.short;

							return (
								<div
									className="space-y-2 rounded-lg border p-3"
									key={item.productId}
								>
									<div className="flex flex-wrap items-center justify-between gap-2 text-sm">
										<span className="font-medium">{item.productName}</span>
										<span className="text-muted-foreground text-xs">
											Dispatched: {item.qtyDispatched} · Sold: {item.qtySold} ·
											Remaining: {item.qtyRemaining} {item.packUnit}
										</span>
									</div>
									<div className="grid gap-2 sm:grid-cols-3">
										<div className="space-y-1">
											<Label
												className="text-xs"
												htmlFor={`ret-${item.productId}`}
											>
												Returned
											</Label>
											<Input
												id={`ret-${item.productId}`}
												min={0}
												onChange={(e) =>
													patchLine(item.productId, item.qtyRemaining, {
														returnedQty: e.target.value,
													})
												}
												step={1}
												type="number"
												value={state.returnedQty}
											/>
										</div>
										<div className="space-y-1">
											<Label
												className="text-xs"
												htmlFor={`dmg-${item.productId}`}
											>
												Damaged
											</Label>
											<Input
												id={`dmg-${item.productId}`}
												min={0}
												onChange={(e) =>
													patchLine(item.productId, item.qtyRemaining, {
														damagedQty: e.target.value,
													})
												}
												step={1}
												type="number"
												value={state.damagedQty}
											/>
										</div>
										<div className="space-y-1">
											<Label
												className="text-xs"
												htmlFor={`sht-${item.productId}`}
											>
												Short
											</Label>
											<Input
												id={`sht-${item.productId}`}
												min={0}
												onChange={(e) =>
													patchLine(item.productId, item.qtyRemaining, {
														shortQty: e.target.value,
													})
												}
												step={1}
												type="number"
												value={state.shortQty}
											/>
										</div>
									</div>
									{getBalanceHint(counts.total, item.qtyRemaining)}
									{lossQty > 0 ? (
										<div className="grid gap-2 pt-1 sm:grid-cols-2">
											<Select
												onValueChange={(value) => {
													if (value) {
														patchLine(item.productId, item.qtyRemaining, {
															disposition: value as DispositionType,
														});
													}
												}}
												value={state.disposition}
											>
												<SelectTrigger className="w-full">
													<SelectValue placeholder="Disposition">
														{DISPOSITION_LABELS[state.disposition]}
													</SelectValue>
												</SelectTrigger>
												<SelectContent>
													<SelectItem value="COMPANY_LOSS">
														Company Loss
													</SelectItem>
													<SelectItem value="WORKER_RECOVERY">
														Worker Recovery
													</SelectItem>
													<SelectItem value="SPLIT">
														Split Loss / Recovery
													</SelectItem>
												</SelectContent>
											</Select>
											{state.disposition === "SPLIT" ? (
												<Input
													min={0}
													onChange={(e) =>
														patchLine(item.productId, item.qtyRemaining, {
															recoveryRupees: e.target.value,
														})
													}
													placeholder="Worker recovery ₹"
													step="0.01"
													type="number"
													value={state.recoveryRupees}
												/>
											) : null}
										</div>
									) : null}
								</div>
							);
						})}
					</div>

					<div className="space-y-1.5">
						<Label htmlFor="close-note">Closing Note (optional)</Label>
						<Input
							id="close-note"
							onChange={(e) => setNote(e.target.value)}
							placeholder="Return or damage remarks..."
							value={note}
						/>
					</div>

					<DialogFooter>
						<Button onClick={resetAndClose} type="button" variant="outline">
							Cancel
						</Button>
						<Button disabled={closeMutation.isPending} type="submit">
							{closeMutation.isPending
								? "Closing Shift..."
								: "Close Shift & Reconcile"}
						</Button>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
}
