import { SETTLEMENT_STATUSES } from "@godamse/db/models/employee-settlement.model";
import { isValidDateKey } from "@godamse/utils";
import { z } from "zod";

const dateKeySchema = z
	.string()
	.refine(isValidDateKey, "Date must be in YYYY-MM-DD format");

export const COLLECTION_PAYMENT_MODES = [
	"CASH",
	"WORKER_UPI",
	"WAREHOUSE_UPI",
] as const;

export const DISPOSITION_TYPES = [
	"COMPANY_LOSS",
	"WORKER_RECOVERY",
	"SPLIT",
] as const;

export const closeBucketLineSchema = z.object({
	productId: z.string().trim().min(1, "Product is required"),
	returnedQty: z.coerce.number().int().min(0).default(0),
	damagedQty: z.coerce.number().int().min(0).default(0),
	shortQty: z.coerce.number().int().min(0).default(0),
	disposition: z.enum(DISPOSITION_TYPES).default("COMPANY_LOSS"),
	recoveryAmountPaise: z.coerce.number().int().min(0).default(0),
});

export const closeBucketSchema = z.object({
	items: z.array(closeBucketLineSchema).min(1, "Provide bucket reconciliation"),
	note: z.string().trim().max(500).optional(),
	clientRequestId: z.string().trim().min(1).max(100).optional(),
});

export const createCollectionSchema = z.object({
	warehouseId: z.string().trim().min(1, "Warehouse is required"),
	customerId: z.string().trim().min(1, "Customer is required"),
	employeeId: z.string().trim().min(1).optional(),
	amountPaise: z.coerce
		.number()
		.int("Amount must be in integer paise")
		.positive("Amount must be greater than 0"),
	paymentMode: z.enum(COLLECTION_PAYMENT_MODES),
	note: z.string().trim().max(300).optional(),
	clientRequestId: z.string().trim().min(1).max(100).optional(),
});

export const listCollectionsQuerySchema = z.object({
	warehouseId: z.string().trim().optional(),
	customerId: z.string().trim().optional(),
	employeeId: z.string().trim().optional(),
	page: z.coerce.number().int().positive().default(1),
	limit: z.coerce.number().int().positive().max(100).default(30),
});

export const listSettlementsQuerySchema = z.object({
	warehouseId: z.string().trim().optional(),
	employeeId: z.string().trim().optional(),
	status: z.enum(SETTLEMENT_STATUSES).optional(),
	fromDate: dateKeySchema.optional(),
	toDate: dateKeySchema.optional(),
	page: z.coerce.number().int().positive().default(1),
	limit: z.coerce.number().int().positive().max(100).default(30),
});

export const reconcileSettlementSchema = z.object({
	warehouseId: z.string().trim().min(1, "Warehouse is required"),
	employeeId: z.string().trim().min(1, "Employee is required"),
	settlementDate: dateKeySchema.optional(),
});

export const submitSettlementSchema = z.object({
	cashSubmittedPaise: z.coerce.number().int().min(0).default(0),
	workerUpiSubmittedPaise: z.coerce.number().int().min(0).default(0),
	utrNote: z.string().trim().max(200).optional(),
	note: z.string().trim().max(300).optional(),
});

export const settlementIdParamSchema = z.object({
	id: z.string().trim().min(1, "Settlement ID is required"),
});

export const createExpenseSchema = z.object({
	warehouseId: z.string().trim().min(1).optional(),
	category: z.string().trim().min(1, "Category is required").max(80),
	amountPaise: z.coerce
		.number()
		.int("Amount must be in integer paise")
		.positive("Amount must be greater than 0"),
	expenseDate: dateKeySchema.optional(),
	note: z.string().trim().max(400).optional(),
});

export const listExpensesQuerySchema = z.object({
	warehouseId: z.string().trim().optional(),
	category: z.string().trim().optional(),
	fromDate: dateKeySchema.optional(),
	toDate: dateKeySchema.optional(),
	page: z.coerce.number().int().positive().default(1),
	limit: z.coerce.number().int().positive().max(100).default(30),
});

export const expenseIdParamSchema = z.object({
	id: z.string().trim().min(1, "Expense ID is required"),
});

export const dashboardRangeQuerySchema = z.object({
	fromDate: dateKeySchema.optional(),
	toDate: dateKeySchema.optional(),
});

export const employeeDashboardQuerySchema = z.object({
	employeeId: z.string().trim().min(1).optional(),
	statDate: dateKeySchema.optional(),
});

export type CloseBucketInput = z.infer<typeof closeBucketSchema>;
export type CreateCollectionInput = z.infer<typeof createCollectionSchema>;
export type ListCollectionsQuery = z.infer<typeof listCollectionsQuerySchema>;
export type ListSettlementsQuery = z.infer<typeof listSettlementsQuerySchema>;
export type ReconcileSettlementInput = z.infer<
	typeof reconcileSettlementSchema
>;
export type SubmitSettlementInput = z.infer<typeof submitSettlementSchema>;
export type CreateExpenseInput = z.infer<typeof createExpenseSchema>;
export type ListExpensesQuery = z.infer<typeof listExpensesQuerySchema>;
export type DashboardRangeQuery = z.infer<typeof dashboardRangeQuerySchema>;
export type EmployeeDashboardQuery = z.infer<
	typeof employeeDashboardQuerySchema
>;
