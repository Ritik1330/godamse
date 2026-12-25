import type { ClientSession } from "@godamse/db";
import { mongoose } from "@godamse/db";
import { Product } from "@godamse/db/models/product.model";
import { StockBatch } from "@godamse/db/models/stock-batch.model";
import { StockLedger } from "@godamse/db/models/stock-ledger.model";
import { Warehouse } from "@godamse/db/models/warehouse.model";
import { WarehouseTransfer } from "@godamse/db/models/warehouse-transfer.model";
import { generateId, toBusinessDateKey } from "@godamse/utils";
import { HTTPException } from "hono/http-exception";
import type {
	CreateTransferInput,
	ListTransfersQuery,
	RecordTransferPaymentInput,
} from "../../schemas/transfer.schema";
import { allocateFifoBatches } from "../inventory/fifo.helper";

const isDuplicateKeyError = (error: unknown): boolean =>
	typeof error === "object" &&
	error !== null &&
	"code" in error &&
	error.code === 11_000;

const derivePaymentStatus = (
	transferAmountPaise: number,
	paidAmountPaise: number
): "PENDING" | "PARTIAL" | "PAID" => {
	if (paidAmountPaise >= transferAmountPaise) {
		return "PAID";
	}
	if (paidAmountPaise > 0) {
		return "PARTIAL";
	}
	return "PENDING";
};

const mergeTransferItems = (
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

const enrichTransfer = async (orgId: string, transferId: string) => {
	const transfer = await WarehouseTransfer.findOne({
		_id: transferId,
		orgId,
	}).lean();
	if (!transfer) {
		throw new HTTPException(404, { message: "Warehouse transfer not found" });
	}

	const [fromWarehouse, toWarehouse] = await Promise.all([
		Warehouse.findOne({ _id: transfer.fromWarehouseId, orgId }).lean(),
		Warehouse.findOne({ _id: transfer.toWarehouseId, orgId }).lean(),
	]);

	return {
		...transfer,
		fromWarehouse: fromWarehouse ?? null,
		toWarehouse: toWarehouse ?? null,
	};
};

export const getWarehouseTransferById = async (orgId: string, id: string) =>
	await enrichTransfer(orgId, id);

const validateTransferParticipants = async (
	orgId: string,
	input: CreateTransferInput,
	mergedItems: Array<{ productId: string; qty: number }>,
	session: ClientSession
) => {
	const fromWarehouse = await Warehouse.findOne({
		_id: input.fromWarehouseId,
		orgId,
		isActive: true,
	})
		.session(session)
		.lean();
	if (!fromWarehouse) {
		throw new HTTPException(404, {
			message: "Source active warehouse not found",
		});
	}

	const toWarehouse = await Warehouse.findOne({
		_id: input.toWarehouseId,
		orgId,
		isActive: true,
	})
		.session(session)
		.lean();
	if (!toWarehouse) {
		throw new HTTPException(404, {
			message: "Destination active warehouse not found",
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

	return new Map(products.map((doc) => [doc._id, doc]));
};

type TransferTargetBatchDoc = {
	_id: string;
	orgId: string;
	productId: string;
	purchasedAt: Date;
	qtyReceived: number;
	qtyRemaining: number;
	sourceBatchId: string;
	sourceTransferId: string;
	sourceType: "TRANSFER_IN";
	supplierId: string | null;
	unitCostPaise: number;
	warehouseId: string;
};

type TransferLedgerDoc = {
	batchId: string;
	batchQtyAfter: number;
	clientRequestId: string | null;
	createdBy: string;
	note: string | null;
	orgId: string;
	productId: string;
	qtyChange: number;
	refId: string;
	refType: "WAREHOUSE_TRANSFER";
	type: "TRANSFER_IN" | "TRANSFER_OUT";
	unitCostPaise: number;
	warehouseId: string;
};

const buildInitialPayment = (
	initialPaidPaise: number,
	input: CreateTransferInput,
	transferredAt: Date,
	actorUserId: string
) => {
	if (initialPaidPaise <= 0) {
		return {
			paymentMode: null,
			paymentHistory: [],
		};
	}

	const paymentMode = input.paymentMode ?? ("CASH" as const);
	return {
		paymentMode,
		paymentHistory: [
			{
				_id: generateId(),
				amountPaise: initialPaidPaise,
				mode: paymentMode,
				note: input.paymentNote || null,
				clientRequestId: input.clientRequestId
					? `${input.clientRequestId}:init`
					: null,
				paidAt: transferredAt,
				recordedBy: actorUserId,
			},
		],
	};
};

const runCreateTransferTx = async (
	orgId: string,
	actorUserId: string,
	input: CreateTransferInput,
	session: ClientSession
): Promise<{ isDuplicate: boolean; transferId: string }> => {
	if (input.clientRequestId) {
		const existingInTx = await WarehouseTransfer.findOne({
			orgId,
			clientRequestId: input.clientRequestId,
		})
			.session(session)
			.lean();
		if (existingInTx) {
			return { transferId: existingInTx._id, isDuplicate: true };
		}
	}

	const mergedItems = mergeTransferItems(input.items);
	const productMap = await validateTransferParticipants(
		orgId,
		input,
		mergedItems,
		session
	);

	const transferId = generateId();
	const transferredAt = input.transferredAt
		? new Date(input.transferredAt)
		: new Date();
	const transferDate = toBusinessDateKey(transferredAt);

	let transferAmountPaise = 0;
	const transferItems: Array<{
		batchAllocations: Array<{
			purchasedAt: Date;
			qty: number;
			sourceBatchId: string;
			targetBatchId: string;
			unitCostPaise: number;
		}>;
		packUnit: string;
		productId: string;
		productName: string;
		qty: number;
		sku: string;
		subUnit: string | null;
		totalCostPaise: number;
		unitsPerPack: number | null;
	}> = [];
	const targetBatchDocs: TransferTargetBatchDoc[] = [];
	const ledgerDocs: TransferLedgerDoc[] = [];

	for (const line of mergedItems) {
		const product = productMap.get(line.productId);
		if (!product) {
			throw new HTTPException(404, {
				message: `Product not found: ${line.productId}`,
			});
		}

		// biome-ignore lint/performance/noAwaitInLoops: MongoDB replica-set transactions require sequential operations per session
		const { allocations, totalCostPaise } = await allocateFifoBatches({
			orgId,
			warehouseId: input.fromWarehouseId,
			productId: line.productId,
			qty: line.qty,
			session,
		});

		const lineAllocations = allocations.map((slice) => {
			const targetBatchId = generateId();
			targetBatchDocs.push({
				_id: targetBatchId,
				orgId,
				warehouseId: input.toWarehouseId,
				productId: line.productId,
				supplierId: slice.supplierId,
				sourceType: "TRANSFER_IN",
				sourceTransferId: transferId,
				sourceBatchId: slice.batchId,
				qtyReceived: slice.qty,
				qtyRemaining: slice.qty,
				unitCostPaise: slice.unitCostPaise,
				purchasedAt: slice.purchasedAt,
			});

			ledgerDocs.push(
				{
					orgId,
					warehouseId: input.fromWarehouseId,
					productId: line.productId,
					batchId: slice.batchId,
					type: "TRANSFER_OUT",
					qtyChange: -slice.qty,
					batchQtyAfter: slice.batchQtyAfter,
					unitCostPaise: slice.unitCostPaise,
					refType: "WAREHOUSE_TRANSFER",
					refId: transferId,
					clientRequestId: input.clientRequestId || null,
					note: input.note || null,
					createdBy: actorUserId,
				},
				{
					orgId,
					warehouseId: input.toWarehouseId,
					productId: line.productId,
					batchId: targetBatchId,
					type: "TRANSFER_IN",
					qtyChange: slice.qty,
					batchQtyAfter: slice.qty,
					unitCostPaise: slice.unitCostPaise,
					refType: "WAREHOUSE_TRANSFER",
					refId: transferId,
					clientRequestId: input.clientRequestId || null,
					note: input.note || null,
					createdBy: actorUserId,
				}
			);

			return {
				sourceBatchId: slice.batchId,
				targetBatchId,
				qty: slice.qty,
				unitCostPaise: slice.unitCostPaise,
				purchasedAt: slice.purchasedAt,
			};
		});

		transferAmountPaise += totalCostPaise;
		transferItems.push({
			productId: product._id,
			productName: product.name,
			sku: product.sku,
			packUnit: product.packUnit,
			subUnit: product.subUnit ?? null,
			unitsPerPack: product.unitsPerPack ?? null,
			qty: line.qty,
			totalCostPaise,
			batchAllocations: lineAllocations,
		});
	}

	const initialPaidPaise = input.initialPaidAmountPaise ?? 0;
	if (initialPaidPaise > transferAmountPaise) {
		throw new HTTPException(400, {
			message: "Initial paid amount cannot exceed transfer FIFO cost total",
		});
	}

	const paymentStatus = derivePaymentStatus(
		transferAmountPaise,
		initialPaidPaise
	);
	const initPayment = buildInitialPayment(
		initialPaidPaise,
		input,
		transferredAt,
		actorUserId
	);

	await StockBatch.insertMany(targetBatchDocs, { session });
	await StockLedger.insertMany(ledgerDocs, { session });
	await WarehouseTransfer.create(
		[
			{
				_id: transferId,
				orgId,
				fromWarehouseId: input.fromWarehouseId,
				toWarehouseId: input.toWarehouseId,
				transferDate,
				transferredAt,
				items: transferItems,
				transferAmountPaise,
				paidAmountPaise: initialPaidPaise,
				paymentStatus,
				paymentMode: initPayment.paymentMode,
				paymentNote: input.paymentNote || null,
				settledAt: paymentStatus === "PAID" ? transferredAt : null,
				paymentHistory: initPayment.paymentHistory,
				note: input.note || null,
				clientRequestId: input.clientRequestId || null,
				createdBy: actorUserId,
			},
		],
		{ session }
	);

	return { transferId, isDuplicate: false };
};

export const createWarehouseTransfer = async (
	orgId: string,
	actorUserId: string,
	input: CreateTransferInput
) => {
	if (input.clientRequestId) {
		const existing = await WarehouseTransfer.findOne({
			orgId,
			clientRequestId: input.clientRequestId,
		}).lean();
		if (existing) {
			const enriched = await enrichTransfer(orgId, existing._id);
			return { transfer: enriched, isDuplicate: true };
		}
	}

	const session = await mongoose.startSession();
	try {
		let transferId = "";
		let isDuplicate = false;

		await session.withTransaction(async () => {
			const result = await runCreateTransferTx(
				orgId,
				actorUserId,
				input,
				session
			);
			({ transferId, isDuplicate } = result);
		});

		const enriched = await enrichTransfer(orgId, transferId);
		return { transfer: enriched, isDuplicate };
	} catch (error) {
		if (input.clientRequestId && isDuplicateKeyError(error)) {
			const existing = await WarehouseTransfer.findOne({
				orgId,
				clientRequestId: input.clientRequestId,
			}).lean();
			if (existing) {
				const enriched = await enrichTransfer(orgId, existing._id);
				return { transfer: enriched, isDuplicate: true };
			}
		}

		throw error;
	} finally {
		await session.endSession();
	}
};

export const recordTransferPayment = async (
	orgId: string,
	actorUserId: string,
	transferId: string,
	input: RecordTransferPaymentInput
) => {
	const session = await mongoose.startSession();
	try {
		let isDuplicate = false;

		await session.withTransaction(async () => {
			const transfer = await WarehouseTransfer.findOne({
				_id: transferId,
				orgId,
			})
				.session(session)
				.lean();

			if (!transfer) {
				throw new HTTPException(404, {
					message: "Warehouse transfer not found",
				});
			}

			if (
				input.clientRequestId &&
				transfer.paymentHistory.some(
					(entry) => entry.clientRequestId === input.clientRequestId
				)
			) {
				isDuplicate = true;
				return;
			}

			const remainingPaise =
				transfer.transferAmountPaise - transfer.paidAmountPaise;
			if (input.amountPaise > remainingPaise) {
				throw new HTTPException(400, {
					message: "Payment amount exceeds remaining pending transfer balance",
				});
			}

			const now = new Date();
			const nextPaidPaise = transfer.paidAmountPaise + input.amountPaise;
			const nextStatus = derivePaymentStatus(
				transfer.transferAmountPaise,
				nextPaidPaise
			);

			await WarehouseTransfer.updateOne(
				{ _id: transferId, orgId },
				{
					$set: {
						paidAmountPaise: nextPaidPaise,
						paymentStatus: nextStatus,
						paymentMode: input.mode,
						paymentNote: input.note || null,
						settledAt: nextStatus === "PAID" ? now : null,
					},
					$push: {
						paymentHistory: {
							_id: generateId(),
							amountPaise: input.amountPaise,
							mode: input.mode,
							note: input.note || null,
							clientRequestId: input.clientRequestId || null,
							paidAt: now,
							recordedBy: actorUserId,
						},
					},
				},
				{ session }
			);
		});

		const enriched = await enrichTransfer(orgId, transferId);
		return { transfer: enriched, isDuplicate };
	} finally {
		await session.endSession();
	}
};

export const listWarehouseTransfers = async (
	orgId: string,
	query: ListTransfersQuery
) => {
	const filter: Record<string, unknown> = { orgId };
	if (query.fromWarehouseId) {
		filter.fromWarehouseId = query.fromWarehouseId;
	}
	if (query.toWarehouseId) {
		filter.toWarehouseId = query.toWarehouseId;
	}
	if (query.paymentStatus) {
		filter.paymentStatus = query.paymentStatus;
	}
	if (query.fromDate || query.toDate) {
		const dateRange: Record<string, string> = {};
		if (query.fromDate) {
			dateRange.$gte = query.fromDate;
		}
		if (query.toDate) {
			dateRange.$lte = query.toDate;
		}
		filter.transferDate = dateRange;
	}

	const skip = (query.page - 1) * query.limit;
	const [transfers, total] = await Promise.all([
		WarehouseTransfer.find(filter)
			.sort({ transferredAt: -1, _id: -1 })
			.skip(skip)
			.limit(query.limit)
			.lean(),
		WarehouseTransfer.countDocuments(filter),
	]);

	const warehouseIds = [
		...new Set(
			transfers.flatMap((doc) => [doc.fromWarehouseId, doc.toWarehouseId])
		),
	];
	const warehouses = await Warehouse.find({
		orgId,
		_id: { $in: warehouseIds },
	}).lean();
	const warehouseMap = new Map(warehouses.map((doc) => [doc._id, doc]));

	const items = transfers.map((doc) => ({
		...doc,
		fromWarehouse: warehouseMap.get(doc.fromWarehouseId) ?? null,
		toWarehouse: warehouseMap.get(doc.toWarehouseId) ?? null,
	}));

	return { items, total, page: query.page, limit: query.limit };
};

export const getPendingTransferDuesSummary = async (orgId: string) => {
	const [row] = await WarehouseTransfer.aggregate<{
		pendingAmountPaise: number;
		pendingCount: number;
		totalTransferAmountPaise: number;
	}>([
		{ $match: { orgId } },
		{
			$group: {
				_id: null,
				totalTransferAmountPaise: { $sum: "$transferAmountPaise" },
				pendingAmountPaise: {
					$sum: { $subtract: ["$transferAmountPaise", "$paidAmountPaise"] },
				},
				pendingCount: {
					$sum: {
						$cond: [{ $in: ["$paymentStatus", ["PENDING", "PARTIAL"]] }, 1, 0],
					},
				},
			},
		},
	]);

	return {
		pendingCount: row?.pendingCount ?? 0,
		pendingAmountPaise: row?.pendingAmountPaise ?? 0,
		totalTransferAmountPaise: row?.totalTransferAmountPaise ?? 0,
	};
};
