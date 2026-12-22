import { expo } from "@better-auth/expo";
import type { Database } from "@godamse/db";
import { generateId } from "@godamse/utils";
import { betterAuth } from "better-auth";
import { mongodbAdapter } from "better-auth/adapters/mongodb";

export type AuthConfig = {
	BETTER_AUTH_SECRET: string;
	BETTER_AUTH_URL: string;
	CORS_ORIGIN: string;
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
	desktopOrigins: readonly string[] = []
) {
	return betterAuth({
		database: mongodbAdapter(database),
		trustedOrigins: getTrustedOrigins(env.CORS_ORIGIN, desktopOrigins),
		emailAndPassword: { enabled: true },
		secret: env.BETTER_AUTH_SECRET,
		baseURL: env.BETTER_AUTH_URL,
		advanced: {
			database: {
				generateId: () => generateId(),
			},
			defaultCookieAttributes: {
				sameSite: "none",
				secure: true,
				httpOnly: true,
			},
		},
		plugins: [expo()],
	});
}

export type Session = ReturnType<typeof createAuth>["$Infer"]["Session"];
