import ExpensesView from "@/components/owner/operations/expenses-view";

type WarehouseExpensesPageProps = {
	params: Promise<{ warehouseId: string }>;
};

export default async function WarehouseExpensesPage({
	params,
}: WarehouseExpensesPageProps) {
	const { warehouseId } = await params;
	return <ExpensesView lockedWarehouseId={warehouseId} />;
}
