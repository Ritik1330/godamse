import { Customer } from "@godamse/db/models/customer.model";
import { CustomerBalance } from "@godamse/db/models/customer-balance.model";
import { CustomerLedger } from "@godamse/db/models/customer-ledger.model";
import { Employee } from "@godamse/db/models/employee.model";
import { Warehouse } from "@godamse/db/models/warehouse.model";
import { formatPaiseToINR } from "@godamse/utils";
import { HTTPException } from "hono/http-exception";
import { escapeRegex } from "../../lib/regex";
import type {
	AssignCustomerEmployeeInput,
	CreateCustomerInput,
	ListCustomerBalancesQuery,
	ListMasterQuery,
	UpdateCustomerInput,
} from "../../schemas/master-data.schema";

export const listCustomers = async (orgId: string, query: ListMasterQuery) => {
	const filter: Record<string, unknown> = { orgId };

	if (!query.includeInactive) {
		filter.isActive = true;
	}

	if (query.search) {
		const pattern = new RegExp(escapeRegex(query.search), "iu");
		filter.$or = [
			{ shopName: pattern },
			{ name: pattern },
			{ phone: pattern },
			{ address: pattern },
		];
	}

	const skip = (query.page - 1) * query.limit;
	const [items, total] = await Promise.all([
		Customer.find(filter)
			.sort({ isActive: -1, shopName: 1 })
			.skip(skip)
			.limit(query.limit)
			.lean(),
		Customer.countDocuments(filter),
	]);

	return { items, total, page: query.page, limit: query.limit };
};

export const getCustomerById = async (orgId: string, id: string) => {
	const customer = await Customer.findOne({ _id: id, orgId }).lean();
	if (!customer) {
		throw new HTTPException(404, { message: "Customer not found" });
	}

	return customer;
};

export const createCustomer = async (
	orgId: string,
	input: CreateCustomerInput,
	actorUserId?: string
) => {
	const { warehouseId, assignedEmployeeId, ...customerData } = input;
	const customer = await Customer.create({ ...customerData, orgId });

	if (warehouseId) {
		const warehouse = await Warehouse.findOne({
			_id: warehouseId,
			orgId,
		}).lean();

		if (!warehouse) {
			throw new HTTPException(404, { message: "Warehouse not found" });
		}

		let resolvedEmployeeId: string | null = assignedEmployeeId ?? null;
		if (!resolvedEmployeeId && actorUserId) {
			const linkedEmployee = await Employee.findOne({
				orgId,
				userId: actorUserId,
				isActive: true,
			}).lean();
			resolvedEmployeeId = linkedEmployee?._id ?? null;
		}

		await CustomerBalance.findOneAndUpdate(
			{ orgId, warehouseId, customerId: customer._id },
			{
				$set: { assignedEmployeeId: resolvedEmployeeId },
				$setOnInsert: { balancePaise: 0 },
			},
			{ upsert: true, new: true }
		);
	}

	return customer;
};

export const updateCustomer = async (
	orgId: string,
	id: string,
	input: UpdateCustomerInput
) => {
	const customer = await Customer.findOneAndUpdate(
		{ _id: id, orgId },
		{ $set: input },
		{ new: true, runValidators: true }
	).lean();

	if (!customer) {
		throw new HTTPException(404, { message: "Customer not found" });
	}

	return customer;
};

export const deactivateCustomer = async (orgId: string, id: string) =>
	await updateCustomer(orgId, id, { isActive: false });

export const listCustomerBalances = async (
	orgId: string,
	query: ListCustomerBalancesQuery
) => {
	const filter: Record<string, unknown> = {
		orgId,
		warehouseId: query.warehouseId,
	};

	if (query.assignedEmployeeId) {
		filter.assignedEmployeeId = query.assignedEmployeeId;
	}

	if (query.onlyDue) {
		filter.balancePaise = { $gt: 0 };
	}

	const skip = (query.page - 1) * query.limit;
	const [balances, total] = await Promise.all([
		CustomerBalance.find(filter)
			.sort({ balancePaise: -1, updatedAt: -1 })
			.skip(skip)
			.limit(query.limit)
			.lean(),
		CustomerBalance.countDocuments(filter),
	]);

	const customerIds = balances.map((entry) => entry.customerId);
	const customers = await Customer.find({
		orgId,
		_id: { $in: customerIds },
	}).lean();
	const customerMap = new Map(customers.map((doc) => [doc._id, doc]));

	const items = balances.map((entry) => ({
		...entry,
		customer: customerMap.get(entry.customerId) ?? null,
	}));

	return { items, total, page: query.page, limit: query.limit };
};

export const assignCustomerEmployee = async (
	orgId: string,
	customerId: string,
	input: AssignCustomerEmployeeInput
) => {
	const [customer, warehouse] = await Promise.all([
		Customer.findOne({ _id: customerId, orgId }).lean(),
		Warehouse.findOne({ _id: input.warehouseId, orgId }).lean(),
	]);

	if (!customer) {
		throw new HTTPException(404, { message: "Customer not found" });
	}

	if (!warehouse) {
		throw new HTTPException(404, { message: "Warehouse not found" });
	}

	return await CustomerBalance.findOneAndUpdate(
		{ orgId, warehouseId: input.warehouseId, customerId },
		{
			$set: { assignedEmployeeId: input.assignedEmployeeId },
			$setOnInsert: { balancePaise: 0 },
		},
		{ upsert: true, new: true, runValidators: true }
	).lean();
};

const NON_DIGITS_REGEX = /\D/gu;

export const getCustomerLedger = async (
	orgId: string,
	customerId: string,
	warehouseId?: string
) => {
	const customer = await Customer.findOne({ _id: customerId, orgId }).lean();
	if (!customer) {
		throw new HTTPException(404, { message: "Customer not found" });
	}

	const filter: Record<string, unknown> = { orgId, customerId };
	if (warehouseId) {
		filter.warehouseId = warehouseId;
	}

	const [balances, entries] = await Promise.all([
		CustomerBalance.find(filter).lean(),
		CustomerLedger.find(filter)
			.sort({ createdAt: -1, _id: -1 })
			.limit(100)
			.lean(),
	]);

	const totalDuePaise = balances.reduce(
		(sum, row) => sum + Math.max(0, row.balancePaise),
		0
	);
	const digits = (customer.phone ?? "").replace(NON_DIGITS_REGEX, "");
	const normalizedPhone = digits.length === 10 ? `91${digits}` : digits;
	const statementText = [
		`*${customer.shopName}* — Account Statement`,
		`Owner: ${customer.name}`,
		`Total Pending Udhar: *${formatPaiseToINR(totalDuePaise)}*`,
	].join("\n");
	const whatsappUrl = normalizedPhone
		? `https://wa.me/${normalizedPhone}?text=${encodeURIComponent(statementText)}`
		: `https://wa.me/?text=${encodeURIComponent(statementText)}`;

	return {
		customer,
		totalDuePaise,
		balances,
		entries,
		whatsappUrl,
	};
};
