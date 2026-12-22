import { getTrustedOrigins } from "@godamse/auth";
import { serve } from "@hono/node-server";
import { initLogger } from "evlog";
import type { BetterAuthInstance } from "evlog/better-auth";
import { createAuthMiddleware } from "evlog/better-auth";
import { createFsDrain } from "evlog/fs";
import type { EvlogVariables } from "evlog/hono";
import { evlog } from "evlog/hono";
import { Hono } from "hono";
import { cors } from "hono/cors";
import { ENV } from "./env.server";
import { globalErrorHandler, notFoundHandler } from "./error-handler";
import { auth } from "./services";

initLogger({
	env: { service: "godamse-server" },
});

const identifyUser = createAuthMiddleware(auth as BetterAuthInstance, {
	exclude: ["/api/auth/**"],
	maskEmail: true,
});

const app = new Hono<EvlogVariables>();

const allowedOrigins = getTrustedOrigins(ENV.CORS_ORIGIN);

app.use(
	evlog({
		drain: process.env.NODE_ENV === "production" ? undefined : createFsDrain(),
	})
);
app.use(
	"/*",
	cors({
		origin: allowedOrigins,
		allowMethods: ["GET", "POST", "OPTIONS"],
		allowHeaders: ["Content-Type", "Authorization", "expo-origin"],
		credentials: true,
	})
);
app.use("*", async (c, next) => {
	await identifyUser(c.get("log"), c.req.raw.headers, c.req.path);
	await next();
});

app.on(["POST", "GET"], "/api/auth/*", async (c) => auth.handler(c.req.raw));

app.onError(globalErrorHandler);
app.notFound(notFoundHandler);

app.get("/", (c) => c.text("OK"));

export default app;

if (!process.env.VERCEL) {
	serve(
		{
			fetch: app.fetch,
			port: 3000,
		},
		(info) => {
			console.log(`Server is running on http://localhost:${info.port}`);
		}
	);
}
