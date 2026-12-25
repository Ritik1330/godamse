import { z } from "zod";

const MAX_PAGE_LIMIT = 100;
const DEFAULT_PAGE_LIMIT = 20;

export const WAREHOUSE_ROLES = ["MANAGER", "WORKER"] as const;
export const STAFF_TABS = ["active", "past", "all"] as const;

export const employeeIdParamSchema = z.object({
	id: z.string().trim().min(1, "Employee ID is required"),
});

export const warehouseIdParamSchema = z.object({
	warehouseId: z.string().trim().min(1, "Warehouse ID is required"),
});

export const employeeHistoryParamSchema = z.object({
	id: z.string().trim().min(1, "Employee ID is required"),
	warehouseId: z.string().trim().min(1, "Warehouse ID is required"),
});

export const listEmployeesQuerySchema = z.object({
	search: z.string().trim().optional(),
	includeInactive: z
		.enum(["true", "false"])
		.transform((val) => val === "true")
		.optional(),
	page: z.coerce.number().int().positive().default(1),
	limit: z.coerce
		.number()
		.int()
		.positive()
		.max(MAX_PAGE_LIMIT)
		.default(DEFAULT_PAGE_LIMIT),
});

export const listWarehouseStaffQuerySchema = z.object({
	tab: z.enum(STAFF_TABS).default("active"),
});

export const createEmployeeSchema = z.object({
	name: z.string().trim().min(2, "Employee name is required"),
	phone: z.string().trim().optional(),
	userId: z.string().trim().min(1).nullable().optional(),
	warehouseId: z.string().trim().min(1).optional(),
	role: z.enum(WAREHOUSE_ROLES).default("WORKER"),
});

export const updateEmployeeSchema = z.object({
	name: z.string().trim().min(2).optional(),
	phone: z.string().trim().optional(),
	userId: z.string().trim().min(1).nullable().optional(),
	isActive: z.boolean().optional(),
});

export const assignEmployeeWarehouseSchema = z.object({
	warehouseId: z.string().trim().min(1, "Warehouse ID is required"),
	role: z.enum(WAREHOUSE_ROLES).default("WORKER"),
});

export const transferEmployeeSchema = z
	.object({
		fromWarehouseId: z.string().trim().min(1, "Source warehouse is required"),
		toWarehouseId: z.string().trim().min(1, "Target warehouse is required"),
		role: z.enum(WAREHOUSE_ROLES).default("WORKER"),
	})
	.refine((data) => data.fromWarehouseId !== data.toWarehouseId, {
		message: "Source and target warehouses must be different",
		path: ["toWarehouseId"],
	});

export type ListEmployeesQuery = z.infer<typeof listEmployeesQuerySchema>;
export type ListWarehouseStaffQuery = z.infer<
	typeof listWarehouseStaffQuerySchema
>;
export type CreateEmployeeInput = z.infer<typeof createEmployeeSchema>;
export type UpdateEmployeeInput = z.infer<typeof updateEmployeeSchema>;
export type AssignEmployeeWarehouseInput = z.infer<
	typeof assignEmployeeWarehouseSchema
>;
export type TransferEmployeeInput = z.infer<typeof transferEmployeeSchema>;
