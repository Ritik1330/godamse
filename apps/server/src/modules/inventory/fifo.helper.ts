import type { ClientSession } from "@godamse/db";
import { Product } from "@godamse/db/models/product.model";
import { StockBatch } from "@godamse/db/models/stock-batch.model";
import { HTTPException } from "hono/http-exception";

export type FifoAllocation = {
	batchId: string;
	batchQtyAfter: number;
	purchasedAt: Date;
	qty: number;
	supplierId: string | null;
	unitCostPaise: number;
};

type AllocateFifoInput = {
	orgId: string;
	productId: string;
	qty: number;
	session: ClientSession;
	warehouseId: string;
};

type PreviewFifoInput = {
	orgId: string;
	productId: string;
	qty: number;
	warehouseId: string;
};

export const allocateFifoBatches = async ({
	orgId,
	warehouseId,
	productId,
	qty,
	session,
}: AllocateFifoInput): Promise<{
	allocations: FifoAllocation[];
	totalCostPaise: number;
}> => {
	const batches = await StockBatch.find({
		orgId,
		warehouseId,
		productId,
		qtyRemaining: { $gt: 0 },
	})
		.sort({ purchasedAt: 1, _id: 1 })
		.session(session)
		.lean();

	let remaining = qty;
	let totalCostPaise = 0;
	const allocations: FifoAllocation[] = [];

	for (const batch of batches) {
		if (remaining <= 0) {
			break;
		}

		const take = Math.min(batch.qtyRemaining, remaining);
		// biome-ignore lint/performance/noAwaitInLoops: MongoDB replica-set transactions require sequential operations per session
		const updateResult = await StockBatch.updateOne(
			{ _id: batch._id, orgId, qtyRemaining: { $gte: take } },
			{ $inc: { qtyRemaining: -take } },
			{ session }
		);

		if (updateResult.modifiedCount !== 1) {
			throw new HTTPException(409, {
				message:
					"Stock changed concurrently while allocating FIFO batch. Please retry.",
			});
		}

		allocations.push({
			batchId: batch._id,
			qty: take,
			batchQtyAfter: batch.qtyRemaining - take,
			unitCostPaise: batch.unitCostPaise,
			purchasedAt: batch.purchasedAt,
			supplierId: batch.supplierId ?? null,
		});
		totalCostPaise += take * batch.unitCostPaise;
		remaining -= take;
	}

	if (remaining > 0) {
		const product = await Product.findOne({ _id: productId, orgId })
			.session(session)
			.lean();
		const label = product ? `${product.name} (${product.sku})` : productId;
		throw new HTTPException(400, {
			message: `Insufficient stock for ${label}. Short by ${remaining} unit(s).`,
		});
	}

	return { allocations, totalCostPaise };
};

export const previewFifoAllocations = async ({
	orgId,
	warehouseId,
	productId,
	qty,
}: PreviewFifoInput) => {
	const batches = await StockBatch.find({
		orgId,
		warehouseId,
		productId,
		qtyRemaining: { $gt: 0 },
	})
		.sort({ purchasedAt: 1, _id: 1 })
		.lean();

	let remaining = qty;
	let totalAvailableQty = 0;
	let totalCostPaise = 0;
	const allocations: Array<{
		batchId: string;
		purchasedAt: Date;
		qty: number;
		unitCostPaise: number;
	}> = [];

	for (const batch of batches) {
		totalAvailableQty += batch.qtyRemaining;
		if (remaining <= 0) {
			continue;
		}

		const take = Math.min(batch.qtyRemaining, remaining);
		allocations.push({
			batchId: batch._id,
			qty: take,
			unitCostPaise: batch.unitCostPaise,
			purchasedAt: batch.purchasedAt,
		});
		totalCostPaise += take * batch.unitCostPaise;
		remaining -= take;
	}

	return {
		requestedQty: qty,
		totalAvailableQty,
		fulfilledQty: qty - Math.max(0, remaining),
		shortQty: Math.max(0, remaining),
		estimatedCostPaise: totalCostPaise,
		allocations,
	};
};
