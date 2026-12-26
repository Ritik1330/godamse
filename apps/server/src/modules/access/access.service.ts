import { mongoose } from "@godamse/db";
import { Employee } from "@godamse/db/models/employee.model";
import { EmployeeWarehouse } from "@godamse/db/models/employee-warehouse.model";
import { Warehouse } from "@godamse/db/models/warehouse.model";
import { HTTPException } from "hono/http-exception";

export type OrgRole = "owner" | "admin" | "member" | null;

export type AssignedWarehouseAccess = {
	role: "MANAGER" | "WORKER";
	warehouseCode: string;
	warehouseId: string;
	warehouseName: string;
};

export type UserAccessInfo = {
	assignedWarehouses: AssignedWarehouseAccess[];
	defaultRedirect: string;
	employeeId: string | null;
	employeeName: string | null;
	isOwnerOrAdmin: boolean;
	orgId: string | null;
	orgRole: OrgRole;
};

export const getMemberOrgRole = async (
	orgId: string,
	userId: string
): Promise<OrgRole> => {
	const { db } = mongoose.connection;
	if (!db) {
		return null;
	}
	const member = await db
		.collection("member")
		.findOne({ organizationId: orgId, userId }, { projection: { role: 1 } });

	if (!member || typeof member.role !== "string") {
		return null;
	}
	if (
		member.role === "owner" ||
		member.role === "admin" ||
		member.role === "member"
	) {
		return member.role;
	}
	return "member";
};

export const assertOrgAdmin = async (
	orgId: string,
	userId: string
): Promise<void> => {
	const role = await getMemberOrgRole(orgId, userId);
	if (role !== "owner" && role !== "admin") {
		throw new HTTPException(403, {
			message: "Owner or admin permission required for this action",
		});
	}
};

export const assertWarehouseAccess = async (
	orgId: string,
	userId: string,
	warehouseId: string
): Promise<void> => {
	const role = await getMemberOrgRole(orgId, userId);
	if (role === "owner" || role === "admin") {
		return;
	}

	const employee = await Employee.findOne({
		orgId,
		userId,
		isActive: true,
	}).lean();
	if (!employee) {
		throw new HTTPException(403, {
			message: "Warehouse manager access required",
		});
	}

	const assignment = await EmployeeWarehouse.findOne({
		orgId,
		employeeId: employee._id,
		warehouseId,
		role: "MANAGER",
		isActive: true,
	}).lean();

	if (!assignment) {
		throw new HTTPException(403, {
			message: "You are not assigned as manager for this warehouse",
		});
	}
};

export type ActorScope = {
	employeeId: string | null;
	isOwnerOrAdmin: boolean;
	managedWarehouseIds: string[];
};

export const getActorScope = async (
	orgId: string,
	userId: string
): Promise<ActorScope> => {
	const role = await getMemberOrgRole(orgId, userId);
	if (role === "owner" || role === "admin") {
		return {
			isOwnerOrAdmin: true,
			employeeId: null,
			managedWarehouseIds: [],
		};
	}

	const employee = await Employee.findOne({
		orgId,
		userId,
		isActive: true,
	}).lean();
	if (!employee) {
		return {
			isOwnerOrAdmin: false,
			employeeId: null,
			managedWarehouseIds: [],
		};
	}

	const managerRows = await EmployeeWarehouse.find({
		orgId,
		employeeId: employee._id,
		role: "MANAGER",
		isActive: true,
	})
		.select({ warehouseId: 1 })
		.lean();

	return {
		isOwnerOrAdmin: false,
		employeeId: employee._id,
		managedWarehouseIds: managerRows.map((row) => row.warehouseId),
	};
};

const ensureActiveOrganization = async (
	userId: string,
	orgId: string | null,
	sessionId?: string
): Promise<string | null> => {
	if (orgId) {
		return orgId;
	}

	const { db } = mongoose.connection;
	if (!db) {
		return null;
	}

	const membership = await db
		.collection("member")
		.findOne(
			{ userId },
			{ sort: { createdAt: 1 }, projection: { organizationId: 1 } }
		);
	const resolvedOrgId =
		membership && typeof membership.organizationId === "string"
			? membership.organizationId
			: null;

	if (resolvedOrgId && sessionId) {
		await db
			.collection("session")
			.updateOne({ _id: sessionId } as Record<string, unknown>, {
				$set: { activeOrganizationId: resolvedOrgId },
			});
	}

	return resolvedOrgId;
};

export const resolveUserAccess = async (
	userId: string,
	orgId: string | null,
	sessionId?: string
): Promise<UserAccessInfo> => {
	const activeOrgId = await ensureActiveOrganization(userId, orgId, sessionId);

	if (!activeOrgId) {
		return {
			orgId: null,
			orgRole: null,
			isOwnerOrAdmin: false,
			employeeId: null,
			employeeName: null,
			assignedWarehouses: [],
			defaultRedirect: "/owner/organizations",
		};
	}

	const [orgRole, employee] = await Promise.all([
		getMemberOrgRole(activeOrgId, userId),
		Employee.findOne({ orgId: activeOrgId, userId, isActive: true }).lean(),
	]);

	const isOwnerOrAdmin = orgRole === "owner" || orgRole === "admin";
	let assignedWarehouses: AssignedWarehouseAccess[] = [];

	if (employee) {
		const mappings = await EmployeeWarehouse.find({
			orgId: activeOrgId,
			employeeId: employee._id,
			isActive: true,
		}).lean();
		const warehouseIds = mappings.map((row) => row.warehouseId);
		const warehouses = await Warehouse.find({
			orgId: activeOrgId,
			_id: { $in: warehouseIds },
		}).lean();
		const warehouseMap = new Map(warehouses.map((wh) => [wh._id, wh]));

		assignedWarehouses = mappings.map((row) => {
			const warehouse = warehouseMap.get(row.warehouseId);
			return {
				warehouseId: row.warehouseId,
				warehouseName: warehouse?.name ?? row.warehouseId,
				warehouseCode: warehouse?.code ?? "",
				role: row.role,
			};
		});
	}

	const managerWarehouse = assignedWarehouses.find(
		(entry) => entry.role === "MANAGER"
	);

	let defaultRedirect = "/employee";
	if (isOwnerOrAdmin) {
		defaultRedirect = "/owner/dashboard";
	} else if (managerWarehouse) {
		defaultRedirect = `/warehouse/${managerWarehouse.warehouseId}`;
	}

	return {
		orgId: activeOrgId,
		orgRole,
		isOwnerOrAdmin,
		employeeId: employee?._id ?? null,
		employeeName: employee?.name ?? null,
		assignedWarehouses,
		defaultRedirect,
	};
};
