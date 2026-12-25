import WarehouseDashboardView from "@/components/owner/dashboard/warehouse-dashboard-view";

type WarehousePageProps = {
	params: Promise<{ warehouseId: string }>;
};

export default async function WarehousePage({ params }: WarehousePageProps) {
	const { warehouseId } = await params;
	return <WarehouseDashboardView warehouseId={warehouseId} />;
}
