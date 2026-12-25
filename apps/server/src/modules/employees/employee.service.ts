import type { ClientSession } from "@godamse/db";
import { mongoose } from "@godamse/db";
import { Employee } from "@godamse/db/models/employee.model";
import { EmployeeWarehouse } from "@godamse/db/models/employee-warehouse.model";
import { Warehouse } from "@godamse/db/models/warehouse.model";
import { HTTPException } from "hono/http-exception";
import { escapeRegex } from "../../lib/regex";
import type {
	AssignEmployeeWarehouseInput,
	CreateEmployeeInput,
	ListEmployeesQuery,
	ListWarehouseStaffQuery,
	TransferEmployeeInput,
	UpdateEmployeeInput,
} from "../../schemas/employee.schema";

const assertOrgMember = async (
	orgId: string,
	userId: string,
	session?: ClientSession
): Promise<void> => {
	const { db } = mongoose.connection;
	if (!db) {
		return;
	}

	const member = await db
		.collection("member")
		.findOne(
			{ organizationId: orgId, userId },
			{ session, projection: { _id: 1 } }
		);

	if (!member) {
		throw new HTTPException(400, {
			message:
				"Selected user is not a member of this organization. Invite them first.",
		});
	}
};

const checkTransferBlockers = async (
	orgId: string,
	employeeId: string,
	fromWarehouseId: string,
	session: ClientSession
): Promise<void> => {
	const { db } = mongoose.connection;
	if (!db) {
		return;
	}

	const openBucket = await db
		.collection("employeeBuckets")
		.findOne(
			{ orgId, warehouseId: fromWarehouseId, employeeId, status: "OPEN" },
			{ session, projection: { _id: 1 } }
		);

	if (openBucket) {
		throw new HTTPException(409, {
			message:
				"Cannot transfer employee: an open bucket with unsold stock exists in the source warehouse",
		});
	}

	const pendingSettlement = await db.collection("employeeSettlements").findOne(
		{
			orgId,
			warehouseId: fromWarehouseId,
			employeeId,
			status: { $in: ["PENDING", "PARTIAL"] },
		},
		{ session, projection: { _id: 1 } }
	);

	if (pendingSettlement) {
		throw new HTTPException(409, {
			message:
				"Cannot transfer employee: pending cash or personal UPI settlement exists in the source warehouse",
		});
	}
};

export const listEmployees = async (
	orgId: string,
	query: ListEmployeesQuery
) => {
	const filter: Record<string, unknown> = { orgId };

	if (!query.includeInactive) {
		filter.isActive = true;
	}

	if (query.search) {
		const pattern = new RegExp(escapeRegex(query.search), "iu");
		filter.$or = [{ name: pattern }, { phone: pattern }];
	}

	const skip = (query.page - 1) * query.limit;
	const [employees, total] = await Promise.all([
		Employee.find(filter)
			.sort({ isActive: -1, name: 1 })
			.skip(skip)
			.limit(query.limit)
			.lean(),
		Employee.countDocuments(filter),
	]);

	const employeeIds = employees.map((emp) => emp._id);
	const activeMappings = await EmployeeWarehouse.find({
		orgId,
		employeeId: { $in: employeeIds },
		isActive: true,
	}).lean();

	const warehouseIds = activeMappings.map((row) => row.warehouseId);
	const warehouses = await Warehouse.find({
		orgId,
		_id: { $in: warehouseIds },
	}).lean();
	const warehouseMap = new Map(warehouses.map((wh) => [wh._id, wh]));

	const mappingsByEmployee = new Map<
		string,
		Array<{
			_id: string;
			assignedAt: Date;
			role: "MANAGER" | "WORKER";
			warehouseCode: string;
			warehouseId: string;
			warehouseName: string;
		}>
	>();

	for (const row of activeMappings) {
		const warehouse = warehouseMap.get(row.warehouseId);
		const existing = mappingsByEmployee.get(row.employeeId) ?? [];
		existing.push({
			_id: row._id,
			warehouseId: row.warehouseId,
			warehouseName: warehouse?.name ?? row.warehouseId,
			warehouseCode: warehouse?.code ?? "",
			role: row.role,
			assignedAt: row.assignedAt,
		});
		mappingsByEmployee.set(row.employeeId, existing);
	}

	const items = employees.map((emp) => ({
		...emp,
		activeWarehouses: mappingsByEmployee.get(emp._id) ?? [],
	}));

	return { items, total, page: query.page, limit: query.limit };
};

export const getEmployeeById = async (orgId: string, id: string) => {
	const employee = await Employee.findOne({ _id: id, orgId }).lean();
	if (!employee) {
		throw new HTTPException(404, { message: "Employee not found" });
	}

	const mappings = await EmployeeWarehouse.find({ orgId, employeeId: id })
		.sort({ isActive: -1, assignedAt: -1 })
		.lean();
	const warehouseIds = mappings.map((row) => row.warehouseId);
	const warehouses = await Warehouse.find({
		orgId,
		_id: { $in: warehouseIds },
	}).lean();
	const warehouseMap = new Map(warehouses.map((wh) => [wh._id, wh]));

	return {
		...employee,
		warehouses: mappings.map((row) => ({
			...row,
			warehouse: warehouseMap.get(row.warehouseId) ?? null,
		})),
	};
};

export const createEmployee = async (
	orgId: string,
	input: CreateEmployeeInput
) => {
	const session = await mongoose.startSession();
	try {
		let createdId = "";
		await session.withTransaction(async () => {
			if (input.userId) {
				await assertOrgMember(orgId, input.userId, session);
			}

			if (input.warehouseId) {
				const warehouse = await Warehouse.findOne({
					_id: input.warehouseId,
					orgId,
					isActive: true,
				})
					.session(session)
					.lean();

				if (!warehouse) {
					throw new HTTPException(404, {
						message: "Active warehouse not found",
					});
				}
			}

			const [employee] = await Employee.create(
				[
					{
						orgId,
						name: input.name,
						phone: input.phone,
						userId: input.userId ?? null,
					},
				],
				{ session }
			);

			if (!employee) {
				throw new HTTPException(500, {
					message: "Failed to create employee",
				});
			}

			createdId = employee._id;

			if (input.warehouseId) {
				await EmployeeWarehouse.create(
					[
						{
							orgId,
							employeeId: employee._id,
							warehouseId: input.warehouseId,
							role: input.role,
							isActive: true,
							assignedAt: new Date(),
							unassignedAt: null,
						},
					],
					{ session }
				);
			}
		});

		return await getEmployeeById(orgId, createdId);
	} finally {
		await session.endSession();
	}
};

export const updateEmployee = async (
	orgId: string,
	id: string,
	input: UpdateEmployeeInput
) => {
	if (input.userId) {
		await assertOrgMember(orgId, input.userId);
	}

	const employee = await Employee.findOneAndUpdate(
		{ _id: id, orgId },
		{ $set: input },
		{ new: true, runValidators: true }
	).lean();

	if (!employee) {
		throw new HTTPException(404, { message: "Employee not found" });
	}

	return employee;
};

export const deactivateEmployee = async (orgId: string, id: string) =>
	await updateEmployee(orgId, id, { isActive: false });

export const assignEmployeeToWarehouse = async (
	orgId: string,
	employeeId: string,
	input: AssignEmployeeWarehouseInput
) => {
	const [employee, warehouse] = await Promise.all([
		Employee.findOne({ _id: employeeId, orgId, isActive: true }).lean(),
		Warehouse.findOne({
			_id: input.warehouseId,
			orgId,
			isActive: true,
		}).lean(),
	]);

	if (!employee) {
		throw new HTTPException(404, { message: "Active employee not found" });
	}

	if (!warehouse) {
		throw new HTTPException(404, { message: "Active warehouse not found" });
	}

	const existing = await EmployeeWarehouse.findOne({
		orgId,
		employeeId,
		warehouseId: input.warehouseId,
		isActive: true,
	}).lean();

	if (existing) {
		return await EmployeeWarehouse.findOneAndUpdate(
			{ _id: existing._id, orgId },
			{ $set: { role: input.role } },
			{ new: true }
		).lean();
	}

	return await EmployeeWarehouse.create({
		orgId,
		employeeId,
		warehouseId: input.warehouseId,
		role: input.role,
		isActive: true,
		assignedAt: new Date(),
		unassignedAt: null,
	});
};

export const transferEmployeeWarehouse = async (
	orgId: string,
	employeeId: string,
	input: TransferEmployeeInput
) => {
	const session = await mongoose.startSession();
	try {
		let newMappingId = "";
		await session.withTransaction(async () => {
			const employee = await Employee.findOne({
				_id: employeeId,
				orgId,
				isActive: true,
			})
				.session(session)
				.lean();

			if (!employee) {
				throw new HTTPException(404, { message: "Active employee not found" });
			}

			const targetWarehouse = await Warehouse.findOne({
				_id: input.toWarehouseId,
				orgId,
				isActive: true,
			})
				.session(session)
				.lean();

			if (!targetWarehouse) {
				throw new HTTPException(404, {
					message: "Target active warehouse not found",
				});
			}

			const oldMapping = await EmployeeWarehouse.findOne({
				orgId,
				employeeId,
				warehouseId: input.fromWarehouseId,
				isActive: true,
			})
				.session(session)
				.lean();

			if (!oldMapping) {
				throw new HTTPException(404, {
					message: "Employee is not actively assigned to source warehouse",
				});
			}

			await checkTransferBlockers(
				orgId,
				employeeId,
				input.fromWarehouseId,
				session
			);

			const now = new Date();
			await EmployeeWarehouse.updateOne(
				{ _id: oldMapping._id, orgId, isActive: true },
				{ $set: { isActive: false, unassignedAt: now } },
				{ session }
			);

			const alreadyInTarget = await EmployeeWarehouse.findOne({
				orgId,
				employeeId,
				warehouseId: input.toWarehouseId,
				isActive: true,
			})
				.session(session)
				.lean();

			if (alreadyInTarget) {
				newMappingId = alreadyInTarget._id;
				return;
			}

			const [created] = await EmployeeWarehouse.create(
				[
					{
						orgId,
						employeeId,
						warehouseId: input.toWarehouseId,
						role: input.role,
						isActive: true,
						assignedAt: now,
						unassignedAt: null,
					},
				],
				{ session }
			);

			newMappingId = created?._id ?? "";
		});

		return await EmployeeWarehouse.findOne({
			_id: newMappingId,
			orgId,
		}).lean();
	} finally {
		await session.endSession();
	}
};

export const listWarehouseStaff = async (
	orgId: string,
	warehouseId: string,
	query: ListWarehouseStaffQuery
) => {
	const warehouse = await Warehouse.findOne({
		_id: warehouseId,
		orgId,
	}).lean();

	if (!warehouse) {
		throw new HTTPException(404, { message: "Warehouse not found" });
	}

	const filter: Record<string, unknown> = { orgId, warehouseId };
	if (query.tab === "active") {
		filter.isActive = true;
	} else if (query.tab === "past") {
		filter.isActive = false;
	}

	const mappings = await EmployeeWarehouse.find(filter)
		.sort({ isActive: -1, assignedAt: -1 })
		.lean();

	const employeeIds = mappings.map((row) => row.employeeId);
	const employees = await Employee.find({
		orgId,
		_id: { $in: employeeIds },
	}).lean();
	const employeeMap = new Map(employees.map((emp) => [emp._id, emp]));

	return mappings.map((row) => {
		const employee = employeeMap.get(row.employeeId);
		const name = employee?.name ?? row.employeeId;
		return {
			...row,
			employee: employee ?? null,
			filterLabel: row.isActive ? name : `${name} (Transferred)`,
		};
	});
};

export const getEmployeeWarehouseHistory = async (
	orgId: string,
	employeeId: string,
	warehouseId: string
) => {
	const [employee, mappings] = await Promise.all([
		Employee.findOne({ _id: employeeId, orgId }).lean(),
		EmployeeWarehouse.find({ orgId, employeeId, warehouseId })
			.sort({ assignedAt: -1 })
			.lean(),
	]);

	if (!employee) {
		throw new HTTPException(404, { message: "Employee not found" });
	}

	const { db } = mongoose.connection;
	const [buckets, sales, collections, settlements] = db
		? await Promise.all([
				db
					.collection("employeeBuckets")
					.find({ orgId, warehouseId, employeeId })
					.sort({ bucketDate: -1 })
					.limit(50)
					.toArray(),
				db
					.collection("sales")
					.find({ orgId, warehouseId, employeeId })
					.sort({ soldAt: -1 })
					.limit(50)
					.toArray(),
				db
					.collection("customerLedgers")
					.find({ orgId, warehouseId, employeeId, type: "CREDIT_COLLECTION" })
					.sort({ createdAt: -1 })
					.limit(50)
					.toArray(),
				db
					.collection("employeeSettlements")
					.find({ orgId, warehouseId, employeeId })
					.sort({ settlementDate: -1 })
					.limit(50)
					.toArray(),
			])
		: [[], [], [], []];

	return {
		employee,
		assignments: mappings,
		buckets,
		sales,
		collections,
		settlements,
	};
};
