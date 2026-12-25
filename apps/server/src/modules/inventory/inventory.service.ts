import type { ClientSession } from "@godamse/db";
import { mongoose } from "@godamse/db";
import { Product } from "@godamse/db/models/product.model";
import { Purchase } from "@godamse/db/models/purchase.model";
import { StockBatch } from "@godamse/db/models/stock-batch.model";
import { StockLedger } from "@godamse/db/models/stock-ledger.model";
import { Supplier } from "@godamse/db/models/supplier.model";
import { Warehouse } from "@godamse/db/models/warehouse.model";
import { toBusinessDateKey } from "@godamse/utils";
import { HTTPException } from "hono/http-exception";
import { escapeRegex } from "../../lib/regex";
import type {
	CreatePurchaseInput,
	ListPurchasesQuery,
	ListStockBatchesQuery,
	ListStockLedgersQuery,
	ListWarehouseStockQuery,
} from "../../schemas/inventory.schema";

const isDuplicateKeyError = (error: unknown): boolean =>
	typeof error === "object" &&
	error !== null &&
	"code" in error &&
	error.code === 11_000;

const enrichPurchase = async (orgId: string, purchaseId: string) => {
	const purchase = await Purchase.findOne({ _id: purchaseId, orgId }).lean();
	if (!purchase) {
		throw new HTTPException(404, { message: "Purchase not found" });
	}

	const [warehouse, supplier, batches] = await Promise.all([
		Warehouse.findOne({ _id: purchase.warehouseId, orgId }).lean(),
		Supplier.findOne({ _id: purchase.supplierId, orgId }).lean(),
		StockBatch.find({ orgId, purchaseId: purchase._id })
			.sort({ purchasedAt: 1, _id: 1 })
			.lean(),
	]);

	const productIds = batches.map((batch) => batch.productId);
	const products = await Product.find({
		orgId,
		_id: { $in: productIds },
	}).lean();
	const productMap = new Map(products.map((doc) => [doc._id, doc]));

	return {
		...purchase,
		warehouse: warehouse ?? null,
		supplier: supplier ?? null,
		batches: batches.map((batch) => ({
			...batch,
			product: productMap.get(batch.productId) ?? null,
		})),
	};
};

export const getPurchaseById = async (orgId: string, id: string) =>
	await enrichPurchase(orgId, id);

const runCreatePurchaseTx = async (
	orgId: string,
	actorUserId: string,
	input: CreatePurchaseInput,
	session: ClientSession
): Promise<{ isDuplicate: boolean; purchaseId: string }> => {
	if (input.clientRequestId) {
		const existingInTx = await Purchase.findOne({
			orgId,
			clientRequestId: input.clientRequestId,
		})
			.session(session)
			.lean();
		if (existingInTx) {
			return { purchaseId: existingInTx._id, isDuplicate: true };
		}
	}

	const warehouse = await Warehouse.findOne({
		_id: input.warehouseId,
		orgId,
		isActive: true,
	})
		.session(session)
		.lean();
	if (!warehouse) {
		throw new HTTPException(404, { message: "Active warehouse not found" });
	}

	const supplier = await Supplier.findOne({
		_id: input.supplierId,
		orgId,
		isActive: true,
	})
		.session(session)
		.lean();
	if (!supplier) {
		throw new HTTPException(404, { message: "Active supplier not found" });
	}

	const uniqueProductIds = [
		...new Set(input.items.map((item) => item.productId)),
	];
	const activeProducts = await Product.find({
		_id: { $in: uniqueProductIds },
		orgId,
		isActive: true,
	})
		.session(session)
		.select({ _id: 1 })
		.lean();

	if (activeProducts.length !== uniqueProductIds.length) {
		const foundIds = new Set(activeProducts.map((doc) => doc._id));
		const missingId = uniqueProductIds.find((id) => !foundIds.has(id));
		throw new HTTPException(404, {
			message: `Active product not found: ${missingId ?? "unknown"}`,
		});
	}

	const purchasedAt = input.purchasedAt
		? new Date(input.purchasedAt)
		: new Date();
	const purchaseDate = toBusinessDateKey(purchasedAt);
	const totalCostPaise = input.items.reduce(
		(sum, item) => sum + item.qtyReceived * item.unitCostPaise,
		0
	);

	const [purchase] = await Purchase.create(
		[
			{
				orgId,
				warehouseId: input.warehouseId,
				supplierId: input.supplierId,
				supplierInvoiceNo: input.supplierInvoiceNo || null,
				purchaseDate,
				purchasedAt,
				totalCostPaise,
				itemCount: input.items.length,
				note: input.note || null,
				clientRequestId: input.clientRequestId || null,
				createdBy: actorUserId,
			},
		],
		{ session }
	);

	if (!purchase) {
		throw new HTTPException(500, { message: "Failed to create purchase" });
	}

	const batchDocs = input.items.map((item) => ({
		orgId,
		warehouseId: input.warehouseId,
		productId: item.productId,
		supplierId: input.supplierId,
		purchaseId: purchase._id,
		sourceType: "PURCHASE" as const,
		qtyReceived: item.qtyReceived,
		qtyRemaining: item.qtyReceived,
		unitCostPaise: item.unitCostPaise,
		purchasedAt,
	}));

	const createdBatches = await StockBatch.insertMany(batchDocs, { session });

	const ledgerDocs = createdBatches.map((batch) => ({
		orgId,
		warehouseId: input.warehouseId,
		productId: batch.productId,
		batchId: batch._id,
		type: "PURCHASE" as const,
		qtyChange: batch.qtyReceived,
		batchQtyAfter: batch.qtyReceived,
		unitCostPaise: batch.unitCostPaise,
		refType: "STOCK_BATCH" as const,
		refId: batch._id,
		clientRequestId: input.clientRequestId || null,
		note: input.note || null,
		createdBy: actorUserId,
	}));

	await StockLedger.insertMany(ledgerDocs, { session });

	return { purchaseId: purchase._id, isDuplicate: false };
};

export const createPurchase = async (
	orgId: string,
	actorUserId: string,
	input: CreatePurchaseInput
) => {
	if (input.clientRequestId) {
		const existing = await Purchase.findOne({
			orgId,
			clientRequestId: input.clientRequestId,
		}).lean();
		if (existing) {
			const enriched = await enrichPurchase(orgId, existing._id);
			return { purchase: enriched, isDuplicate: true };
		}
	}

	const session = await mongoose.startSession();
	try {
		let createdPurchaseId = "";
		let isDuplicate = false;

		await session.withTransaction(async () => {
			const result = await runCreatePurchaseTx(
				orgId,
				actorUserId,
				input,
				session
			);
			({ purchaseId: createdPurchaseId, isDuplicate } = result);
		});

		const enriched = await enrichPurchase(orgId, createdPurchaseId);
		return { purchase: enriched, isDuplicate };
	} catch (error) {
		if (input.clientRequestId && isDuplicateKeyError(error)) {
			const existing = await Purchase.findOne({
				orgId,
				clientRequestId: input.clientRequestId,
			}).lean();
			if (existing) {
				const enriched = await enrichPurchase(orgId, existing._id);
				return { purchase: enriched, isDuplicate: true };
			}
		}

		throw error;
	} finally {
		await session.endSession();
	}
};

export const listPurchases = async (
	orgId: string,
	query: ListPurchasesQuery
) => {
	const filter: Record<string, unknown> = { orgId };

	if (query.warehouseId) {
		filter.warehouseId = query.warehouseId;
	}
	if (query.supplierId) {
		filter.supplierId = query.supplierId;
	}
	if (query.fromDate || query.toDate) {
		const dateRange: Record<string, string> = {};
		if (query.fromDate) {
			dateRange.$gte = query.fromDate;
		}
		if (query.toDate) {
			dateRange.$lte = query.toDate;
		}
		filter.purchaseDate = dateRange;
	}

	const skip = (query.page - 1) * query.limit;
	const [purchases, total] = await Promise.all([
		Purchase.find(filter)
			.sort({ purchasedAt: -1, _id: -1 })
			.skip(skip)
			.limit(query.limit)
			.lean(),
		Purchase.countDocuments(filter),
	]);

	const warehouseIds = [...new Set(purchases.map((doc) => doc.warehouseId))];
	const supplierIds = [...new Set(purchases.map((doc) => doc.supplierId))];

	const [warehouses, suppliers] = await Promise.all([
		Warehouse.find({ orgId, _id: { $in: warehouseIds } }).lean(),
		Supplier.find({ orgId, _id: { $in: supplierIds } }).lean(),
	]);

	const warehouseMap = new Map(warehouses.map((doc) => [doc._id, doc]));
	const supplierMap = new Map(suppliers.map((doc) => [doc._id, doc]));

	const items = purchases.map((doc) => ({
		...doc,
		warehouse: warehouseMap.get(doc.warehouseId) ?? null,
		supplier: supplierMap.get(doc.supplierId) ?? null,
	}));

	return { items, total, page: query.page, limit: query.limit };
};

type AggregatedStockRow = {
	_id: string;
	batchCount: number;
	maxUnitCostPaise: number;
	minUnitCostPaise: number;
	oldestBatchAt: Date;
	qtyRemaining: number;
	stockValuePaise: number;
};

export const getWarehouseStockSummary = async (
	orgId: string,
	warehouseId: string,
	query: ListWarehouseStockQuery
) => {
	const warehouse = await Warehouse.findOne({ _id: warehouseId, orgId }).lean();
	if (!warehouse) {
		throw new HTTPException(404, { message: "Warehouse not found" });
	}

	const aggregated = await StockBatch.aggregate<AggregatedStockRow>([
		{
			$match: {
				orgId,
				warehouseId,
				qtyRemaining: { $gt: 0 },
			},
		},
		{
			$group: {
				_id: "$productId",
				qtyRemaining: { $sum: "$qtyRemaining" },
				stockValuePaise: {
					$sum: { $multiply: ["$qtyRemaining", "$unitCostPaise"] },
				},
				batchCount: { $sum: 1 },
				oldestBatchAt: { $min: "$purchasedAt" },
				minUnitCostPaise: { $min: "$unitCostPaise" },
				maxUnitCostPaise: { $max: "$unitCostPaise" },
			},
		},
	]);

	const aggMap = new Map(aggregated.map((row) => [row._id, row]));

	const productFilter: Record<string, unknown> = { orgId };
	if (query.includeOutOfStock) {
		productFilter.isActive = true;
	} else {
		productFilter._id = { $in: [...aggMap.keys()] };
	}
	if (query.search) {
		const pattern = new RegExp(escapeRegex(query.search), "iu");
		productFilter.$or = [{ name: pattern }, { sku: pattern }];
	}

	const products = await Product.find(productFilter).sort({ name: 1 }).lean();

	let totalStockValuePaise = 0;
	let totalQtyRemaining = 0;

	const items = products.map((product) => {
		const stats = aggMap.get(product._id);
		const qtyRemaining = stats?.qtyRemaining ?? 0;
		const stockValuePaise = stats?.stockValuePaise ?? 0;

		totalStockValuePaise += stockValuePaise;
		totalQtyRemaining += qtyRemaining;

		return {
			productId: product._id,
			product,
			qtyRemaining,
			stockValuePaise,
			weightedAvgCostPaise:
				qtyRemaining > 0 ? Math.round(stockValuePaise / qtyRemaining) : 0,
			batchCount: stats?.batchCount ?? 0,
			oldestBatchAt: stats?.oldestBatchAt ?? null,
			minUnitCostPaise: stats?.minUnitCostPaise ?? 0,
			maxUnitCostPaise: stats?.maxUnitCostPaise ?? 0,
		};
	});

	return {
		warehouse,
		summary: {
			skuCount: items.filter((item) => item.qtyRemaining > 0).length,
			totalQtyRemaining,
			totalStockValuePaise,
		},
		items,
	};
};

export const listStockBatches = async (
	orgId: string,
	query: ListStockBatchesQuery
) => {
	const filter: Record<string, unknown> = { orgId };
	if (query.warehouseId) {
		filter.warehouseId = query.warehouseId;
	}
	if (query.productId) {
		filter.productId = query.productId;
	}
	if (query.onlyAvailable) {
		filter.qtyRemaining = { $gt: 0 };
	}

	const sortOrder: Record<string, 1 | -1> = query.onlyAvailable
		? { purchasedAt: 1, _id: 1 }
		: { purchasedAt: -1, _id: -1 };

	const skip = (query.page - 1) * query.limit;
	const [batches, total] = await Promise.all([
		StockBatch.find(filter)
			.sort(sortOrder)
			.skip(skip)
			.limit(query.limit)
			.lean(),
		StockBatch.countDocuments(filter),
	]);

	const productIds = [...new Set(batches.map((doc) => doc.productId))];
	const warehouseIds = [...new Set(batches.map((doc) => doc.warehouseId))];
	const supplierIds = [
		...new Set(
			batches
				.map((doc) => doc.supplierId)
				.filter((id): id is string => typeof id === "string")
		),
	];

	const [products, warehouses, suppliers] = await Promise.all([
		Product.find({ orgId, _id: { $in: productIds } }).lean(),
		Warehouse.find({ orgId, _id: { $in: warehouseIds } }).lean(),
		Supplier.find({ orgId, _id: { $in: supplierIds } }).lean(),
	]);

	const productMap = new Map(products.map((doc) => [doc._id, doc]));
	const warehouseMap = new Map(warehouses.map((doc) => [doc._id, doc]));
	const supplierMap = new Map(suppliers.map((doc) => [doc._id, doc]));

	const items = batches.map((doc) => ({
		...doc,
		product: productMap.get(doc.productId) ?? null,
		warehouse: warehouseMap.get(doc.warehouseId) ?? null,
		supplier: doc.supplierId ? (supplierMap.get(doc.supplierId) ?? null) : null,
	}));

	return { items, total, page: query.page, limit: query.limit };
};

export const listStockLedgers = async (
	orgId: string,
	query: ListStockLedgersQuery
) => {
	const filter: Record<string, unknown> = { orgId };
	if (query.warehouseId) {
		filter.warehouseId = query.warehouseId;
	}
	if (query.productId) {
		filter.productId = query.productId;
	}
	if (query.batchId) {
		filter.batchId = query.batchId;
	}
	if (query.type) {
		filter.type = query.type;
	}

	const skip = (query.page - 1) * query.limit;
	const [entries, total] = await Promise.all([
		StockLedger.find(filter)
			.sort({ createdAt: -1, _id: -1 })
			.skip(skip)
			.limit(query.limit)
			.lean(),
		StockLedger.countDocuments(filter),
	]);

	const productIds = [...new Set(entries.map((doc) => doc.productId))];
	const warehouseIds = [...new Set(entries.map((doc) => doc.warehouseId))];

	const [products, warehouses] = await Promise.all([
		Product.find({ orgId, _id: { $in: productIds } }).lean(),
		Warehouse.find({ orgId, _id: { $in: warehouseIds } }).lean(),
	]);

	const productMap = new Map(products.map((doc) => [doc._id, doc]));
	const warehouseMap = new Map(warehouses.map((doc) => [doc._id, doc]));

	const items = entries.map((doc) => ({
		...doc,
		product: productMap.get(doc.productId) ?? null,
		warehouse: warehouseMap.get(doc.warehouseId) ?? null,
	}));

	return { items, total, page: query.page, limit: query.limit };
};
