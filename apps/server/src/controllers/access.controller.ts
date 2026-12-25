import { getUserId, requireAuth } from "../lib/auth-middleware";
import { factory } from "../lib/factory";
import { apiSuccess } from "../lib/response";
import { resolveUserAccess } from "../modules/access/access.service";

export const getAccessHandler = factory.defineHandler({})(
	requireAuth,
	async (c) => {
		const userId = getUserId(c);
		const orgId = c.get("orgId");
		const authSession = c.get("authSession");
		const access = await resolveUserAccess(
			userId,
			orgId,
			authSession?.session.id
		);
		return apiSuccess(access, "Access context fetched");
	}
);
