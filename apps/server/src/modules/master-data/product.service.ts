import { Product } from "@godamse/db/models/product.model";
import { HTTPException } from "hono/http-exception";
import { escapeRegex } from "../../lib/regex";
import type {
	CreateProductInput,
	ListMasterQuery,
	UpdateProductInput,
} from "../../schemas/master-data.schema";

export const listProducts = async (orgId: string, query: ListMasterQuery) => {
	const filter: Record<string, unknown> = { orgId };

	if (!query.includeInactive) {
		filter.isActive = true;
	}

	if (query.search) {
		const pattern = new RegExp(escapeRegex(query.search), "iu");
		filter.$or = [{ name: pattern }, { sku: pattern }];
	}

	const skip = (query.page - 1) * query.limit;
	const [items, total] = await Promise.all([
		Product.find(filter)
			.sort({ isActive: -1, name: 1 })
			.skip(skip)
			.limit(query.limit)
			.lean(),
		Product.countDocuments(filter),
	]);

	return { items, total, page: query.page, limit: query.limit };
};

export const getProductById = async (orgId: string, id: string) => {
	const product = await Product.findOne({ _id: id, orgId }).lean();
	if (!product) {
		throw new HTTPException(404, { message: "Product not found" });
	}

	return product;
};

export const createProduct = async (orgId: string, input: CreateProductInput) =>
	await Product.create({ ...input, orgId });

export const updateProduct = async (
	orgId: string,
	id: string,
	input: UpdateProductInput
) => {
	const product = await Product.findOneAndUpdate(
		{ _id: id, orgId },
		{ $set: input },
		{ new: true, runValidators: true }
	).lean();

	if (!product) {
		throw new HTTPException(404, { message: "Product not found" });
	}

	return product;
};

export const deactivateProduct = async (orgId: string, id: string) =>
	await updateProduct(orgId, id, { isActive: false });
