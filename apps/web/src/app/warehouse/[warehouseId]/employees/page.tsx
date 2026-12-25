import WarehouseStaffView from "@/components/owner/employees/warehouse-staff-view";

type WarehouseStaffRouteProps = {
	params: Promise<{ warehouseId: string }>;
};

export default async function WarehouseStaffRoute({
	params,
}: WarehouseStaffRouteProps) {
	const { warehouseId } = await params;
	return <WarehouseStaffView warehouseId={warehouseId} />;
}
