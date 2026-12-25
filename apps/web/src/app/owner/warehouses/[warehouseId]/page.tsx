import WarehouseDashboardView from "@/components/owner/dashboard/warehouse-dashboard-view";

type WarehouseDashboardPageProps = {
	params: Promise<{ warehouseId: string }>;
};

export default async function WarehouseDashboardPage({
	params,
}: WarehouseDashboardPageProps) {
	const { warehouseId } = await params;
	return <WarehouseDashboardView warehouseId={warehouseId} />;
}
