import SettlementsView from "@/components/owner/operations/settlements-view";

type WarehouseSettlementsPageProps = {
	params: Promise<{ warehouseId: string }>;
};

export default async function WarehouseSettlementsPage({
	params,
}: WarehouseSettlementsPageProps) {
	const { warehouseId } = await params;
	return <SettlementsView lockedWarehouseId={warehouseId} />;
}
