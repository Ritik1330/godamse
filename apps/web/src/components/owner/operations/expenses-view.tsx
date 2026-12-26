"use client";

import { Badge } from "@godamse/ui/components/badge";
import { Button } from "@godamse/ui/components/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@godamse/ui/components/card";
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
import { Skeleton } from "@godamse/ui/components/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "@godamse/ui/components/table";
import {
	formatPaiseToINR,
	getTodayDateKey,
	rupeesToPaise,
} from "@godamse/utils";
import { PlusIcon, Trash2Icon } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
	useCreateExpense,
	useDeleteExpense,
	useExpenses,
} from "@/hooks/use-operations";
import { useWarehouses } from "@/hooks/use-warehouses";
import { ApiClientError } from "@/lib/api";

const getErrorMessage = (error: unknown): string =>
	error instanceof ApiClientError ? error.message : "Something went wrong";

type ExpensesViewProps = {
	lockedWarehouseId?: string;
};

export default function ExpensesView({
	lockedWarehouseId,
}: ExpensesViewProps = {}) {
	const [isDialogOpen, setIsDialogOpen] = useState(false);
	const [warehouseId, setWarehouseId] = useState(
		lockedWarehouseId ?? "__org__"
	);
	const [category, setCategory] = useState("Transport / Freight");
	const [amountRupees, setAmountRupees] = useState("");
	const [expenseDate, setExpenseDate] = useState(getTodayDateKey());
	const [note, setNote] = useState("");

	const { data: warehousesData } = useWarehouses({ limit: 50 });
	const warehouses = warehousesData?.data ?? [];
	const warehouseMap = new Map(
		warehouses.map((wh) => [wh._id, `${wh.name} (${wh.code})`])
	);

	const { data, isPending } = useExpenses({
		warehouseId: lockedWarehouseId,
		limit: 50,
	});
	const createMutation = useCreateExpense();
	const deleteMutation = useDeleteExpense();

	const expenses = data?.data ?? [];
	const selectedWarehouseLabel =
		warehouseId === "__org__"
			? "Org-wide Overhead"
			: (warehouseMap.get(warehouseId) ?? "Org-wide Overhead");

	const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		const amount = Number(amountRupees);
		if (!(Number.isFinite(amount) && amount > 0)) {
			toast.error("Enter a valid expense amount");
			return;
		}
		try {
			await createMutation.mutateAsync({
				warehouseId:
					lockedWarehouseId ??
					(warehouseId === "__org__" ? undefined : warehouseId),
				category: category.trim(),
				amountPaise: rupeesToPaise(amount),
				expenseDate,
				note: note.trim() || undefined,
			});
			toast.success("Expense recorded");
			setAmountRupees("");
			setNote("");
			setIsDialogOpen(false);
		} catch (error) {
			toast.error(getErrorMessage(error));
		}
	};

	const handleDelete = async (id: string) => {
		try {
			await deleteMutation.mutateAsync(id);
			toast.success("Expense deleted");
		} catch (error) {
			toast.error(getErrorMessage(error));
		}
	};

	return (
		<div className="space-y-4">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div>
					<h1 className="text-2xl font-bold">Expenses</h1>
					<p className="text-muted-foreground text-sm">
						Freight (gaadi ka bhada), rent, fuel, and overhead. Excluded from
						FIFO unit cost and deducted from Net Profit.
					</p>
				</div>
				<Button onClick={() => setIsDialogOpen(true)} type="button">
					<PlusIcon className="mr-1.5 size-4" />
					Add Expense
				</Button>
			</div>

			<Card>
				<CardHeader>
					<CardTitle className="text-base">Expense Ledger</CardTitle>
					<CardDescription>
						{data?.pagination.total ?? 0} total expense(s)
					</CardDescription>
				</CardHeader>
				<CardContent>
					{isPending ? (
						<Skeleton className="h-40 w-full" />
					) : (
						<Table>
							<TableHeader>
								<TableRow>
									<TableHead>Date</TableHead>
									<TableHead>Category</TableHead>
									<TableHead>Scope</TableHead>
									<TableHead>Note</TableHead>
									<TableHead className="text-right">Amount</TableHead>
									<TableHead className="text-right">Action</TableHead>
								</TableRow>
							</TableHeader>
							<TableBody>
								{expenses.length > 0 ? (
									expenses.map((expense) => (
										<TableRow key={expense._id}>
											<TableCell>{expense.expenseDate}</TableCell>
											<TableCell className="font-medium">
												{expense.category}
											</TableCell>
											<TableCell>
												<Badge variant="outline">
													{expense.warehouse
														? expense.warehouse.code
														: "Org-wide"}
												</Badge>
											</TableCell>
											<TableCell>{expense.note || "—"}</TableCell>
											<TableCell className="text-right font-medium">
												{formatPaiseToINR(expense.amountPaise)}
											</TableCell>
											<TableCell className="text-right">
												<Button
													onClick={() => handleDelete(expense._id)}
													size="icon-sm"
													title="Delete expense"
													type="button"
													variant="ghost"
												>
													<Trash2Icon className="text-destructive size-4" />
												</Button>
											</TableCell>
										</TableRow>
									))
								) : (
									<TableRow>
										<TableCell
											className="text-muted-foreground py-8 text-center"
											colSpan={6}
										>
											No expenses recorded yet.
										</TableCell>
									</TableRow>
								)}
							</TableBody>
						</Table>
					)}
				</CardContent>
			</Card>

			<Dialog onOpenChange={setIsDialogOpen} open={isDialogOpen}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Record Expense</DialogTitle>
						<DialogDescription>
							Track freight or operating costs without altering FIFO stock cost.
						</DialogDescription>
					</DialogHeader>
					<form className="space-y-4" onSubmit={handleSubmit}>
						{lockedWarehouseId ? null : (
							<div className="space-y-1.5">
								<Label htmlFor="exp-scope">Scope / Warehouse</Label>
								<Select
									onValueChange={(value) => setWarehouseId(value ?? "__org__")}
									value={warehouseId}
								>
									<SelectTrigger className="w-full" id="exp-scope">
										<SelectValue placeholder="Org-wide Overhead">
											{selectedWarehouseLabel}
										</SelectValue>
									</SelectTrigger>
									<SelectContent>
										<SelectItem value="__org__">Org-wide Overhead</SelectItem>
										{warehouses.map((wh) => (
											<SelectItem key={wh._id} value={wh._id}>
												{wh.name} ({wh.code})
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							</div>
						)}
						<div className="grid gap-3 sm:grid-cols-2">
							<div className="space-y-1.5">
								<Label htmlFor="exp-cat">Category</Label>
								<Input
									id="exp-cat"
									onChange={(e) => setCategory(e.target.value)}
									required
									value={category}
								/>
							</div>
							<div className="space-y-1.5">
								<Label htmlFor="exp-amt">Amount (₹)</Label>
								<Input
									id="exp-amt"
									min="0.01"
									onChange={(e) => setAmountRupees(e.target.value)}
									required
									step="0.01"
									type="number"
									value={amountRupees}
								/>
							</div>
						</div>
						<div className="space-y-1.5">
							<Label htmlFor="exp-date">Date</Label>
							<Input
								id="exp-date"
								onChange={(e) => setExpenseDate(e.target.value)}
								required
								type="date"
								value={expenseDate}
							/>
						</div>
						<div className="space-y-1.5">
							<Label htmlFor="exp-note">Note (optional)</Label>
							<Input
								id="exp-note"
								onChange={(e) => setNote(e.target.value)}
								placeholder="Details..."
								value={note}
							/>
						</div>
						<DialogFooter>
							<Button
								onClick={() => setIsDialogOpen(false)}
								type="button"
								variant="outline"
							>
								Cancel
							</Button>
							<Button disabled={createMutation.isPending} type="submit">
								{createMutation.isPending ? "Saving..." : "Save Expense"}
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>
		</div>
	);
}
