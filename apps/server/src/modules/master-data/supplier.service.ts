import { Supplier } from "@godamse/db/models/supplier.model";
import { HTTPException } from "hono/http-exception";
import { escapeRegex } from "../../lib/regex";
import type {
	CreateSupplierInput,
	ListMasterQuery,
	UpdateSupplierInput,
} from "../../schemas/master-data.schema";

export const listSuppliers = async (orgId: string, query: ListMasterQuery) => {
	const filter: Record<string, unknown> = { orgId };

	if (!query.includeInactive) {
		filter.isActive = true;
	}

	if (query.search) {
		const pattern = new RegExp(escapeRegex(query.search), "iu");
		filter.$or = [{ name: pattern }, { phone: pattern }, { gstin: pattern }];
	}

	const skip = (query.page - 1) * query.limit;
	const [items, total] = await Promise.all([
		Supplier.find(filter)
			.sort({ isActive: -1, name: 1 })
			.skip(skip)
			.limit(query.limit)
			.lean(),
		Supplier.countDocuments(filter),
	]);

	return { items, total, page: query.page, limit: query.limit };
};

export const getSupplierById = async (orgId: string, id: string) => {
	const supplier = await Supplier.findOne({ _id: id, orgId }).lean();
	if (!supplier) {
		throw new HTTPException(404, { message: "Supplier not found" });
	}

	return supplier;
};

export const createSupplier = async (
	orgId: string,
	input: CreateSupplierInput
) => await Supplier.create({ ...input, orgId });

export const updateSupplier = async (
	orgId: string,
	id: string,
	input: UpdateSupplierInput
) => {
	const supplier = await Supplier.findOneAndUpdate(
		{ _id: id, orgId },
		{ $set: input },
		{ new: true, runValidators: true }
	).lean();

	if (!supplier) {
		throw new HTTPException(404, { message: "Supplier not found" });
	}

	return supplier;
};

export const deactivateSupplier = async (orgId: string, id: string) =>
	await updateSupplier(orgId, id, { isActive: false });
