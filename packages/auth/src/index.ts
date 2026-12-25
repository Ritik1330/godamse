import { expo } from "@better-auth/expo";
import type { Database } from "@godamse/db";
import { generateId } from "@godamse/utils";
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";
import { organization } from "better-auth/plugins";

export type InvitationEmailPayload = {
	email: string;
	invitationId: string;
	inviterName: string;
	organizationName: string;
	role: string;
};

export type AuthConfig = {
	BETTER_AUTH_SECRET: string;
	BETTER_AUTH_URL: string;
	CORS_ORIGIN: string;
};

export type CreateAuthOptions = {
	desktopOrigins?: readonly string[];
	onSendInvitationEmail?: (
		payload: InvitationEmailPayload
	) => Promise<void> | void;
};

export const getTrustedOrigins = (
	corsOrigin: string,
	desktopOrigins: readonly string[] = []
): string[] => [
	corsOrigin,
	...desktopOrigins,
	"godamse://",
	"exp://",
	"http://localhost:8081",
];

export function createAuth(
	env: AuthConfig,
	database: Database,
	options: CreateAuthOptions = {}
) {
	const isHttps = env.BETTER_AUTH_URL.startsWith("https://");

	return betterAuth({
		database: mongodbAdapter(database),
		trustedOrigins: getTrustedOrigins(env.CORS_ORIGIN, options.desktopOrigins),
		emailAndPassword: { enabled: true },
		secret: env.BETTER_AUTH_SECRET,
		baseURL: env.BETTER_AUTH_URL,
		databaseHooks: {
			session: {
				create: {
					before: async (session) => {
						const currentOrgId =
							"activeOrganizationId" in session &&
							typeof session.activeOrganizationId === "string"
								? session.activeOrganizationId
								: null;
						if (currentOrgId) {
							return { data: session };
						}

						const membership = await database
							.collection("member")
							.findOne(
								{ userId: session.userId },
								{ sort: { createdAt: 1 }, projection: { organizationId: 1 } }
							);
						const orgId =
							membership && typeof membership.organizationId === "string"
								? membership.organizationId
								: null;

						if (!orgId) {
							return { data: session };
						}

						return {
							data: {
								...session,
								activeOrganizationId: orgId,
							},
						};
					},
				},
			},
		},
		advanced: {
			database: {
				generateId: () => generateId(),
			},
			defaultCookieAttributes: {
				sameSite: isHttps ? "none" : "lax",
				secure: isHttps,
				httpOnly: true,
			},
		},
		plugins: [
			expo(),
			organization({
				allowUserToCreateOrganization: true,
				creatorRole: "owner",
				sendInvitationEmail: async (data) => {
					if (!options.onSendInvitationEmail) {
						return;
					}

					await options.onSendInvitationEmail({
						email: data.email,
						invitationId: data.id,
						inviterName: data.inviter.user.name,
						organizationName: data.organization.name,
						role: data.role,
					});
				},
			}),
		],
	});
}

export type AuthInstance = ReturnType<typeof createAuth>;
export type Session = AuthInstance["$Infer"]["Session"];
