import {
	assignEmployeeWarehouseHandler,
	createEmployeeHandler,
	deleteEmployeeHandler,
	getEmployeeHandler,
	getEmployeeWarehouseHistoryHandler,
	listEmployeesHandler,
	listWarehouseStaffHandler,
	transferEmployeeHandler,
	updateEmployeeHandler,
} from "../controllers/employee.controller";
import { factory } from "../lib/factory";

export const employeeRoutes = factory
	.createApp()
	.get("/", listEmployeesHandler)
	.get("/warehouse/:warehouseId", listWarehouseStaffHandler)
	.get("/:id/history/:warehouseId", getEmployeeWarehouseHistoryHandler)
	.get("/:id", getEmployeeHandler)
	.post("/", createEmployeeHandler)
	.post("/:id/assign", assignEmployeeWarehouseHandler)
	.post("/:id/transfer", transferEmployeeHandler)
	.patch("/:id", updateEmployeeHandler)
	.delete("/:id", deleteEmployeeHandler);
