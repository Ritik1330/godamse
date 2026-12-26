import SalesView from "@/components/owner/sales/sales-view";

type WarehouseSalesPageProps = {
	params: Promise<{ warehouseId: string }>;
};

export default async function WarehouseSalesPage({
	params,
}: WarehouseSalesPageProps) {
	const { warehouseId } = await params;
	return <SalesView lockedWarehouseId={warehouseId} />;
}
