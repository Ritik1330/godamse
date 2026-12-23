import { createAuth } from "@godamse/auth";
import { createDb } from "@godamse/db";
import { log } from "evlog";
import { ENV } from "./env.server";

export const db = await createDb(ENV);
export const auth = createAuth(ENV, db, {
	onSendInvitationEmail: (payload) => {
		const inviteUrl = `${ENV.CORS_ORIGIN}/accept-invitation/${payload.invitationId}`;
		log.info({
			event: "organization.invitation.email",
			email: payload.email,
			organizationName: payload.organizationName,
			role: payload.role,
			inviteUrl,
		});
	},
});
