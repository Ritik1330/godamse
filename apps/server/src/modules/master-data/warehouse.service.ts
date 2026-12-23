import { Warehouse } from "@godamse/db/models/warehouse.model";
import { HTTPException } from "hono/http-exception";
import { escapeRegex } from "../../lib/regex";
import type {
	CreateWarehouseInput,
	ListMasterQuery,
	UpdateWarehouseInput,
} from "../../schemas/master-data.schema";

export const listWarehouses = async (orgId: string, query: ListMasterQuery) => {
	const filter: Record<string, unknown> = { orgId };

	if (!query.includeInactive) {
		filter.isActive = true;
	}

	if (query.search) {
		const pattern = new RegExp(escapeRegex(query.search), "iu");
		filter.$or = [{ name: pattern }, { code: pattern }, { address: pattern }];
	}

	const skip = (query.page - 1) * query.limit;
	const [items, total] = await Promise.all([
		Warehouse.find(filter)
			.sort({ isActive: -1, name: 1 })
			.skip(skip)
			.limit(query.limit)
			.lean(),
		Warehouse.countDocuments(filter),
	]);

	return { items, total, page: query.page, limit: query.limit };
};

export const getWarehouseById = async (orgId: string, id: string) => {
	const warehouse = await Warehouse.findOne({ _id: id, orgId }).lean();
	if (!warehouse) {
		throw new HTTPException(404, { message: "Warehouse not found" });
	}

	return warehouse;
};

export const createWarehouse = async (
	orgId: string,
	input: CreateWarehouseInput
) => await Warehouse.create({ ...input, orgId });

export const updateWarehouse = async (
	orgId: string,
	id: string,
	input: UpdateWarehouseInput
) => {
	const warehouse = await Warehouse.findOneAndUpdate(
		{ _id: id, orgId },
		{ $set: input },
		{ new: true, runValidators: true }
	).lean();

	if (!warehouse) {
		throw new HTTPException(404, { message: "Warehouse not found" });
	}

	return warehouse;
};

export const deactivateWarehouse = async (orgId: string, id: string) =>
	await updateWarehouse(orgId, id, { isActive: false });
