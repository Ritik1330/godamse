import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import { assertOrgAdmin } from "../modules/access/access.service";
import { auth } from "../services";
import type { AppEnv } from "./factory";
import { factory } from "./factory";

export const getOrgId = (c: Context<AppEnv>): string => {
	const orgId = c.get("orgId");
	if (!orgId) {
		throw new HTTPException(403, {
			message: "Select or create an organization first",
		});
	}

	return orgId;
};

export const getUserId = (c: Context<AppEnv>): string => {
	const user = c.get("user");
	if (!user) {
		throw new HTTPException(401, { message: "Authentication required" });
	}

	return user.id;
};

export const requireAuth = factory.defineMiddleware(async (c, next) => {
	const session = await auth.api.getSession({
		headers: c.req.raw.headers,
	});

	if (!session?.user) {
		throw new HTTPException(401, { message: "Authentication required" });
	}

	c.set("authSession", session);
	c.set("user", session.user);
	c.set("orgId", session.session.activeOrganizationId ?? null);

	await next();
});

export const requireOrg = factory.defineMiddleware(async (c, next) => {
	const session = await auth.api.getSession({
		headers: c.req.raw.headers,
	});

	if (!session?.user) {
		throw new HTTPException(401, { message: "Authentication required" });
	}

	const activeOrgId = session.session.activeOrganizationId;
	if (!activeOrgId) {
		throw new HTTPException(403, {
			message: "Select or create an organization first",
		});
	}

	c.set("authSession", session);
	c.set("user", session.user);
	c.set("orgId", activeOrgId);

	await next();
});

export const requireOrgAdmin = factory.defineMiddleware(async (c, next) => {
	const session = await auth.api.getSession({
		headers: c.req.raw.headers,
	});

	if (!session?.user) {
		throw new HTTPException(401, { message: "Authentication required" });
	}

	const activeOrgId = session.session.activeOrganizationId;
	if (!activeOrgId) {
		throw new HTTPException(403, {
			message: "Select or create an organization first",
		});
	}

	await assertOrgAdmin(activeOrgId, session.user.id);

	c.set("authSession", session);
	c.set("user", session.user);
	c.set("orgId", activeOrgId);

	await next();
});
