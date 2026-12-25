import type { ClientSession } from "@godamse/db";
import { mongoose } from "@godamse/db";
import { Employee } from "@godamse/db/models/employee.model";
import { EmployeeBucket } from "@godamse/db/models/employee-bucket.model";
import { EmployeeWarehouse } from "@godamse/db/models/employee-warehouse.model";
import { Product } from "@godamse/db/models/product.model";
import { StockLedger } from "@godamse/db/models/stock-ledger.model";
import { Warehouse } from "@godamse/db/models/warehouse.model";
import { generateId, getTodayDateKey } from "@godamse/utils";
import { HTTPException } from "hono/http-exception";
import type {
	DispatchBucketInput,
	ListBucketsQuery,
} from "../../schemas/sales.schema";
import { allocateFifoBatches } from "../inventory/fifo.helper";

const isDuplicateKeyError = (error: unknown): boolean =>
	typeof error === "object" &&
	error !== null &&
	"code" in error &&
	error.code === 11_000;

const mergeDispatchItems = (
	items: Array<{ productId: string; qty: number }>
): Array<{ productId: string; qty: number }> => {
	const qtyByProduct = new Map<string, number>();
	for (const item of items) {
		qtyByProduct.set(
			item.productId,
			(qtyByProduct.get(item.productId) ?? 0) + item.qty
		);
	}
	return [...qtyByProduct.entries()].map(([productId, qty]) => ({
		productId,
		qty,
	}));
};

const summarizeBucketItems = (
	items: Array<{
		packUnit: string;
		productId: string;
		productName: string;
		qtyDamaged: number;
		qtyDispatched: number;
		qtyReturned: number;
		qtyShort: number;
		qtySold: number;
		sku: string;
		subUnit?: string | null;
		unitsPerPack?: number | null;
		defaultSellingPricePaise?: number | null;
		cgstPercent: number;
		sgstPercent: number;
	}>
) => {
	const byProduct = new Map<
		string,
		{
			cgstPercent: number;
			defaultSellingPricePaise: number | null;
			packUnit: string;
			productId: string;
			productName: string;
			qtyDamaged: number;
			qtyDispatched: number;
			qtyRemaining: number;
			qtyReturned: number;
			qtyShort: number;
			qtySold: number;
			sgstPercent: number;
			sku: string;
			subUnit: string | null;
			unitsPerPack: number | null;
		}
	>();

	for (const item of items) {
		const remaining =
			item.qtyDispatched -
			item.qtySold -
			item.qtyReturned -
			item.qtyDamaged -
			item.qtyShort;
		const existing = byProduct.get(item.productId);
		if (existing) {
			existing.qtyDispatched += item.qtyDispatched;
			existing.qtySold += item.qtySold;
			existing.qtyReturned += item.qtyReturned;
			existing.qtyDamaged += item.qtyDamaged;
			existing.qtyShort += item.qtyShort;
			existing.qtyRemaining += remaining;
		} else {
			byProduct.set(item.productId, {
				productId: item.productId,
				productName: item.productName,
				sku: item.sku,
				packUnit: item.packUnit,
				subUnit: item.subUnit ?? null,
				unitsPerPack: item.unitsPerPack ?? null,
				cgstPercent: item.cgstPercent,
				sgstPercent: item.sgstPercent,
				defaultSellingPricePaise: item.defaultSellingPricePaise ?? null,
				qtyDispatched: item.qtyDispatched,
				qtySold: item.qtySold,
				qtyReturned: item.qtyReturned,
				qtyDamaged: item.qtyDamaged,
				qtyShort: item.qtyShort,
				qtyRemaining: remaining,
			});
		}
	}

	return [...byProduct.values()];
};

const enrichBucket = async (orgId: string, bucketId: string) => {
	const bucket = await EmployeeBucket.findOne({ _id: bucketId, orgId }).lean();
	if (!bucket) {
		throw new HTTPException(404, { message: "Employee bucket not found" });
	}

	const warehouse = await Warehouse.findOne({
		_id: bucket.warehouseId,
		orgId,
	}).lean();

	return {
		...bucket,
		warehouse: warehouse ?? null,
		productSummary: summarizeBucketItems(bucket.items),
	};
};

export const getBucketById = async (orgId: string, id: string) =>
	await enrichBucket(orgId, id);

const validateDispatchParticipants = async (
	orgId: string,
	input: DispatchBucketInput,
	mergedItems: Array<{ productId: string; qty: number }>,
	session: ClientSession
) => {
	const existingOpen = await EmployeeBucket.findOne({
		orgId,
		employeeId: input.employeeId,
		status: "OPEN",
	})
		.session(session)
		.lean();
	if (existingOpen) {
		throw new HTTPException(409, {
			message:
				"Worker already has an OPEN bucket. Close the previous shift before dispatching again.",
		});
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

	const employee = await Employee.findOne({
		_id: input.employeeId,
		orgId,
		isActive: true,
	})
		.session(session)
		.lean();
	if (!employee) {
		throw new HTTPException(404, { message: "Active employee not found" });
	}

	const assignment = await EmployeeWarehouse.findOne({
		orgId,
		employeeId: input.employeeId,
		warehouseId: input.warehouseId,
		isActive: true,
	})
		.session(session)
		.lean();
	if (!assignment) {
		throw new HTTPException(400, {
			message: "Employee is not actively assigned to this warehouse",
		});
	}

	const productIds = mergedItems.map((item) => item.productId);
	const products = await Product.find({
		_id: { $in: productIds },
		orgId,
		isActive: true,
	})
		.session(session)
		.lean();

	if (products.length !== productIds.length) {
		const foundIds = new Set(products.map((doc) => doc._id));
		const missingId = productIds.find((id) => !foundIds.has(id));
		throw new HTTPException(404, {
			message: `Active product not found: ${missingId ?? "unknown"}`,
		});
	}

	return {
		employee,
		productMap: new Map(products.map((doc) => [doc._id, doc])),
	};
};

const runDispatchBucketTx = async (
	orgId: string,
	actorUserId: string,
	input: DispatchBucketInput,
	session: ClientSession
): Promise<{ bucketId: string; isDuplicate: boolean }> => {
	if (input.clientRequestId) {
		const existingInTx = await EmployeeBucket.findOne({
			orgId,
			clientRequestId: input.clientRequestId,
		})
			.session(session)
			.lean();
		if (existingInTx) {
			return { bucketId: existingInTx._id, isDuplicate: true };
		}
	}

	const mergedItems = mergeDispatchItems(input.items);
	const { employee, productMap } = await validateDispatchParticipants(
		orgId,
		input,
		mergedItems,
		session
	);

	const bucketId = generateId();
	const bucketItems: Array<{
		_id: string;
		cgstPercent: number;
		defaultSellingPricePaise: number | null;
		packUnit: string;
		productId: string;
		productName: string;
		purchasedAt: Date;
		qtyDamaged: number;
		qtyDispatched: number;
		qtyReturned: number;
		qtyShort: number;
		qtySold: number;
		sgstPercent: number;
		sku: string;
		sourceBatchId: string;
		subUnit: string | null;
		unitCostPaise: number;
		unitsPerPack: number | null;
	}> = [];
	const ledgerDocs: Array<{
		batchId: string;
		batchQtyAfter: number;
		clientRequestId: string | null;
		createdBy: string;
		note: string | null;
		orgId: string;
		productId: string;
		qtyChange: number;
		refId: string;
		refType: "EMPLOYEE_BUCKET";
		type: "DISPATCH";
		unitCostPaise: number;
		warehouseId: string;
	}> = [];

	for (const line of mergedItems) {
		const product = productMap.get(line.productId);
		if (!product) {
			throw new HTTPException(404, {
				message: `Product not found: ${line.productId}`,
			});
		}

		// biome-ignore lint/performance/noAwaitInLoops: MongoDB replica-set transactions require sequential operations per session
		const { allocations } = await allocateFifoBatches({
			orgId,
			warehouseId: input.warehouseId,
			productId: line.productId,
			qty: line.qty,
			session,
		});

		for (const slice of allocations) {
			bucketItems.push({
				_id: generateId(),
				productId: product._id,
				productName: product.name,
				sku: product.sku,
				packUnit: product.packUnit,
				subUnit: product.subUnit ?? null,
				unitsPerPack: product.unitsPerPack ?? null,
				cgstPercent: product.cgstPercent,
				sgstPercent: product.sgstPercent,
				defaultSellingPricePaise: product.defaultSellingPricePaise ?? null,
				sourceBatchId: slice.batchId,
				unitCostPaise: slice.unitCostPaise,
				purchasedAt: slice.purchasedAt,
				qtyDispatched: slice.qty,
				qtySold: 0,
				qtyReturned: 0,
				qtyDamaged: 0,
				qtyShort: 0,
			});

			ledgerDocs.push({
				orgId,
				warehouseId: input.warehouseId,
				productId: product._id,
				batchId: slice.batchId,
				type: "DISPATCH",
				qtyChange: -slice.qty,
				batchQtyAfter: slice.batchQtyAfter,
				unitCostPaise: slice.unitCostPaise,
				refType: "EMPLOYEE_BUCKET",
				refId: bucketId,
				clientRequestId: input.clientRequestId || null,
				note: input.note || null,
				createdBy: actorUserId,
			});
		}
	}

	await StockLedger.insertMany(ledgerDocs, { session });
	await EmployeeBucket.create(
		[
			{
				_id: bucketId,
				orgId,
				warehouseId: input.warehouseId,
				employeeId: employee._id,
				employeeName: employee.name,
				bucketDate: input.bucketDate ?? getTodayDateKey(),
				status: "OPEN",
				items: bucketItems,
				dispatchedAt: new Date(),
				note: input.note || null,
				clientRequestId: input.clientRequestId || null,
				createdBy: actorUserId,
			},
		],
		{ session }
	);

	return { bucketId, isDuplicate: false };
};

export const dispatchBucket = async (
	orgId: string,
	actorUserId: string,
	input: DispatchBucketInput
) => {
	if (input.clientRequestId) {
		const existing = await EmployeeBucket.findOne({
			orgId,
			clientRequestId: input.clientRequestId,
		}).lean();
		if (existing) {
			const enriched = await enrichBucket(orgId, existing._id);
			return { bucket: enriched, isDuplicate: true };
		}
	}

	const session = await mongoose.startSession();
	try {
		let bucketId = "";
		let isDuplicate = false;

		await session.withTransaction(async () => {
			const result = await runDispatchBucketTx(
				orgId,
				actorUserId,
				input,
				session
			);
			({ bucketId, isDuplicate } = result);
		});

		const enriched = await enrichBucket(orgId, bucketId);
		return { bucket: enriched, isDuplicate };
	} catch (error) {
		if (isDuplicateKeyError(error)) {
			if (input.clientRequestId) {
				const existing = await EmployeeBucket.findOne({
					orgId,
					clientRequestId: input.clientRequestId,
				}).lean();
				if (existing) {
					const enriched = await enrichBucket(orgId, existing._id);
					return { bucket: enriched, isDuplicate: true };
				}
			}

			throw new HTTPException(409, {
				message: "Worker already has an OPEN bucket",
				cause: error,
			});
		}

		throw error;
	} finally {
		await session.endSession();
	}
};

export const listBuckets = async (orgId: string, query: ListBucketsQuery) => {
	const filter: Record<string, unknown> = { orgId };
	if (query.warehouseId) {
		filter.warehouseId = query.warehouseId;
	}
	if (query.employeeId) {
		filter.employeeId = query.employeeId;
	}
	if (query.status) {
		filter.status = query.status;
	}
	if (query.bucketDate) {
		filter.bucketDate = query.bucketDate;
	}

	const skip = (query.page - 1) * query.limit;
	const [buckets, total] = await Promise.all([
		EmployeeBucket.find(filter)
			.sort({ status: 1, dispatchedAt: -1, _id: -1 })
			.skip(skip)
			.limit(query.limit)
			.lean(),
		EmployeeBucket.countDocuments(filter),
	]);

	const warehouseIds = [...new Set(buckets.map((doc) => doc.warehouseId))];
	const warehouses = await Warehouse.find({
		orgId,
		_id: { $in: warehouseIds },
	}).lean();
	const warehouseMap = new Map(warehouses.map((doc) => [doc._id, doc]));

	const items = buckets.map((doc) => ({
		...doc,
		warehouse: warehouseMap.get(doc.warehouseId) ?? null,
		productSummary: summarizeBucketItems(doc.items),
	}));

	return { items, total, page: query.page, limit: query.limit };
};
