import { getTrustedOrigins } from "@godamse/auth";
import { serve } from "@hono/node-server";
import { initLogger } from "evlog";
import type { BetterAuthInstance } from "evlog/better-auth";
import { createAuthMiddleware } from "evlog/better-auth";
import { createFsDrain } from "evlog/fs";
import { evlog } from "evlog/hono";
import { cors } from "hono/cors";
import { ENV } from "./env.server";
import { globalErrorHandler, notFoundHandler } from "./error-handler";
import { factory } from "./lib/factory";
import { accessRoutes } from "./routes/access.route";
import { bucketRoutes } from "./routes/bucket.route";
import { collectionRoutes } from "./routes/collection.route";
import { customerRoutes } from "./routes/customer.route";
import { dashboardRoutes } from "./routes/dashboard.route";
import { employeeRoutes } from "./routes/employee.route";
import { expenseRoutes } from "./routes/expense.route";
import { inventoryRoutes } from "./routes/inventory.route";
import { invoiceRoutes } from "./routes/invoice.route";
import { productRoutes } from "./routes/product.route";
import { purchaseRoutes } from "./routes/purchase.route";
import { saleRoutes } from "./routes/sale.route";
import { settlementRoutes } from "./routes/settlement.route";
import { supplierRoutes } from "./routes/supplier.route";
import { transferRoutes } from "./routes/transfer.route";
import { warehouseRoutes } from "./routes/warehouse.route";
import { auth } from "./services";

initLogger({
	env: { service: "godamse-server" },
});

const identifyUser = createAuthMiddleware(auth as BetterAuthInstance, {
	exclude: ["/api/auth/**", "/api/v1/invoices/**"],
	maskEmail: true,
});

const allowedOrigins = getTrustedOrigins(ENV.CORS_ORIGIN);

const app = factory.createApp();

app.use(
	evlog({
		drain: ENV.NODE_ENV === "production" ? undefined : createFsDrain(),
	})
);
app.use(
	"/*",
	cors({
		origin: allowedOrigins,
		allowMethods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
		allowHeaders: ["Content-Type", "Authorization", "expo-origin"],
		credentials: true,
	})
);
app.use("*", async (c, next) => {
	await identifyUser(c.get("log"), c.req.raw.headers, c.req.path);
	await next();
});

app.on(["POST", "GET"], "/api/auth/*", async (c) => auth.handler(c.req.raw));

const v1Routes = factory
	.createApp()
	.route("/access", accessRoutes)
	.route("/warehouses", warehouseRoutes)
	.route("/products", productRoutes)
	.route("/suppliers", supplierRoutes)
	.route("/customers", customerRoutes)
	.route("/employees", employeeRoutes)
	.route("/purchases", purchaseRoutes)
	.route("/inventory", inventoryRoutes)
	.route("/transfers", transferRoutes)
	.route("/buckets", bucketRoutes)
	.route("/sales", saleRoutes)
	.route("/invoices", invoiceRoutes)
	.route("/collections", collectionRoutes)
	.route("/settlements", settlementRoutes)
	.route("/expenses", expenseRoutes)
	.route("/dashboards", dashboardRoutes);

const routes = app.route("/api/v1", v1Routes);

app.onError(globalErrorHandler);
app.notFound(notFoundHandler);

app.get("/", (c) => c.text("OK"));

export type AppType = typeof routes;
export default app;

if (!process.env.VERCEL) {
	const port = Number(ENV.PORT ?? 3000);
	serve(
		{
			fetch: app.fetch,
			port,
		},
		(info) => {
			console.log(`Server is running on http://localhost:${info.port}`);
		}
	);
}
