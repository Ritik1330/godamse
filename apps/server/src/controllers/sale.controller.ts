import { EmployeeBucket } from "@godamse/db/models/employee-bucket.model";
import { HTTPException } from "hono/http-exception";
import { getOrgId, getUserId, requireOrg } from "../lib/auth-middleware";
import { factory } from "../lib/factory";
import { apiCreated, apiPaginated, apiSuccess } from "../lib/response";
import { getActorScope } from "../modules/access/access.service";
import {
	createSale,
	getSaleById,
	listSales,
} from "../modules/sales/sale.service";
import {
	createSaleSchema,
	listSalesQuerySchema,
	saleIdParamSchema,
} from "../schemas/sales.schema";

const sanitizeSaleForWorker = <
	T extends {
		cogsPaise?: number;
		grossProfitPaise?: number;
		items: Array<{
			batchAllocations?: unknown;
			cogsPaise?: number;
			grossProfitPaise?: number;
		}>;
	},
>(
	sale: T
) => {
	const { cogsPaise: _cogs, grossProfitPaise: _profit, items, ...rest } = sale;
	return {
		...rest,
		items: items.map((item) => {
			const {
				cogsPaise: _itemCogs,
				grossProfitPaise: _itemProfit,
				batchAllocations: _allocs,
				...itemRest
			} = item;
			return itemRest;
		}),
	};
};

export const listSalesHandler = factory.defineHandler({
	query: listSalesQuerySchema,
})(requireOrg, async (c, { query }) => {
	const orgId = getOrgId(c);
	const userId = getUserId(c);
	const scope = await getActorScope(orgId, userId);

	if (scope.isOwnerOrAdmin) {
		const { items, total, page, limit } = await listSales(orgId, query);
		return apiPaginated(items, { total, page, limit }, "Sales fetched");
	}

	const isManagingRequested =
		Boolean(query.warehouseId) &&
		scope.managedWarehouseIds.includes(query.warehouseId ?? "");
	if (isManagingRequested) {
		const { items, total, page, limit } = await listSales(orgId, query);
		return apiPaginated(items, { total, page, limit }, "Sales fetched");
	}

	if (!scope.employeeId) {
		throw new HTTPException(403, {
			message: "No linked employee profile to view sales",
		});
	}

	const { items, total, page, limit } = await listSales(orgId, {
		...query,
		employeeId: scope.employeeId,
	});
	return apiPaginated(
		items.map(sanitizeSaleForWorker),
		{ total, page, limit },
		"Sales fetched"
	);
});

export const getSaleHandler = factory.defineHandler({
	param: saleIdParamSchema,
})(requireOrg, async (c, { param }) => {
	const orgId = getOrgId(c);
	const userId = getUserId(c);
	const scope = await getActorScope(orgId, userId);
	const sale = await getSaleById(orgId, param.id);

	if (
		scope.isOwnerOrAdmin ||
		scope.managedWarehouseIds.includes(sale.warehouseId)
	) {
		return apiSuccess(sale, "Sale fetched");
	}

	if (scope.employeeId && sale.employeeId === scope.employeeId) {
		return apiSuccess(sanitizeSaleForWorker(sale), "Sale fetched");
	}

	throw new HTTPException(403, { message: "Not authorized to view this sale" });
});

export const createSaleHandler = factory.defineHandler({
	json: createSaleSchema,
})(requireOrg, async (c, { json }) => {
	const orgId = getOrgId(c);
	const userId = getUserId(c);
	const scope = await getActorScope(orgId, userId);

	const bucket = await EmployeeBucket.findOne({
		_id: json.bucketId,
		orgId,
	})
		.select({ warehouseId: 1, employeeId: 1 })
		.lean();
	if (!bucket) {
		throw new HTTPException(404, { message: "Employee bucket not found" });
	}

	const canSellAsAdminOrManager =
		scope.isOwnerOrAdmin ||
		scope.managedWarehouseIds.includes(bucket.warehouseId);
	const isOwnBucket =
		Boolean(scope.employeeId) && bucket.employeeId === scope.employeeId;

	if (!(canSellAsAdminOrManager || isOwnBucket)) {
		throw new HTTPException(403, {
			message: "Not authorized to record sales for this bucket",
		});
	}

	const { sale, isDuplicate } = await createSale(orgId, userId, json);
	const payload = canSellAsAdminOrManager ? sale : sanitizeSaleForWorker(sale);
	if (isDuplicate) {
		return apiSuccess(payload, "Sale already recorded");
	}

	c.status(201);
	return apiCreated(payload, "Sale recorded");
});
