import WarehouseStaffView from "@/components/owner/employees/warehouse-staff-view";

type WarehouseEmployeesPageProps = {
	params: Promise<{ warehouseId: string }>;
};

export default async function WarehouseEmployeesPage({
	params,
}: WarehouseEmployeesPageProps) {
	const { warehouseId } = await params;
	return <WarehouseStaffView warehouseId={warehouseId} />;
}
