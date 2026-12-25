import WarehouseStockView from "@/components/owner/inventory/warehouse-stock-view";

type WarehouseStockRouteProps = {
	params: Promise<{ warehouseId: string }>;
};

export default async function WarehouseStockRoute({
	params,
}: WarehouseStockRouteProps) {
	const { warehouseId } = await params;
	return <WarehouseStockView warehouseId={warehouseId} />;
}
