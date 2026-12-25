import WarehouseStockView from "@/components/owner/inventory/warehouse-stock-view";

type WarehouseStockPageProps = {
	params: Promise<{ warehouseId: string }>;
};

export default async function WarehouseStockPage({
	params,
}: WarehouseStockPageProps) {
	const { warehouseId } = await params;
	return <WarehouseStockView warehouseId={warehouseId} />;
}
