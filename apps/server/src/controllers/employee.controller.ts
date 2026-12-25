import { getOrgId, requireOrg, requireOrgAdmin } from "../lib/auth-middleware";
import { factory } from "../lib/factory";
import { apiCreated, apiPaginated, apiSuccess } from "../lib/response";
import {
	assignEmployeeToWarehouse,
	createEmployee,
	deactivateEmployee,
	getEmployeeById,
	getEmployeeWarehouseHistory,
	listEmployees,
	listWarehouseStaff,
	transferEmployeeWarehouse,
	updateEmployee,
} from "../modules/employees/employee.service";
import {
	assignEmployeeWarehouseSchema,
	createEmployeeSchema,
	employeeHistoryParamSchema,
	employeeIdParamSchema,
	listEmployeesQuerySchema,
	listWarehouseStaffQuerySchema,
	transferEmployeeSchema,
	updateEmployeeSchema,
	warehouseIdParamSchema,
} from "../schemas/employee.schema";

export const listEmployeesHandler = factory.defineHandler({
	query: listEmployeesQuerySchema,
})(requireOrg, async (c, { query }) => {
	const orgId = getOrgId(c);
	const { items, total, page, limit } = await listEmployees(orgId, query);
	return apiPaginated(items, { total, page, limit }, "Employees fetched");
});

export const getEmployeeHandler = factory.defineHandler({
	param: employeeIdParamSchema,
})(requireOrg, async (c, { param }) => {
	const orgId = getOrgId(c);
	const employee = await getEmployeeById(orgId, param.id);
	return apiSuccess(employee, "Employee fetched");
});

export const createEmployeeHandler = factory.defineHandler({
	json: createEmployeeSchema,
})(requireOrgAdmin, async (c, { json }) => {
	const orgId = getOrgId(c);
	const employee = await createEmployee(orgId, json);
	c.status(201);
	return apiCreated(employee, "Employee created");
});

export const updateEmployeeHandler = factory.defineHandler({
	param: employeeIdParamSchema,
	json: updateEmployeeSchema,
})(requireOrgAdmin, async (c, { param, json }) => {
	const orgId = getOrgId(c);
	const employee = await updateEmployee(orgId, param.id, json);
	return apiSuccess(employee, "Employee updated");
});

export const deleteEmployeeHandler = factory.defineHandler({
	param: employeeIdParamSchema,
})(requireOrgAdmin, async (c, { param }) => {
	const orgId = getOrgId(c);
	const employee = await deactivateEmployee(orgId, param.id);
	return apiSuccess(employee, "Employee deactivated");
});

export const assignEmployeeWarehouseHandler = factory.defineHandler({
	param: employeeIdParamSchema,
	json: assignEmployeeWarehouseSchema,
})(requireOrgAdmin, async (c, { param, json }) => {
	const orgId = getOrgId(c);
	const mapping = await assignEmployeeToWarehouse(orgId, param.id, json);
	return apiSuccess(mapping, "Employee assigned to warehouse");
});

export const transferEmployeeHandler = factory.defineHandler({
	param: employeeIdParamSchema,
	json: transferEmployeeSchema,
})(requireOrgAdmin, async (c, { param, json }) => {
	const orgId = getOrgId(c);
	const mapping = await transferEmployeeWarehouse(orgId, param.id, json);
	return apiSuccess(mapping, "Employee transferred");
});

export const listWarehouseStaffHandler = factory.defineHandler({
	param: warehouseIdParamSchema,
	query: listWarehouseStaffQuerySchema,
})(requireOrg, async (c, { param, query }) => {
	const orgId = getOrgId(c);
	const staff = await listWarehouseStaff(orgId, param.warehouseId, query);
	return apiSuccess(staff, "Warehouse staff fetched");
});

export const getEmployeeWarehouseHistoryHandler = factory.defineHandler({
	param: employeeHistoryParamSchema,
})(requireOrg, async (c, { param }) => {
	const orgId = getOrgId(c);
	const history = await getEmployeeWarehouseHistory(
		orgId,
		param.id,
		param.warehouseId
	);
	return apiSuccess(history, "Employee warehouse history fetched");
});
