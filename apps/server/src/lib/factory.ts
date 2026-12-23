import type { Session } from "@godamse/auth";
import type { EvlogVariables } from "evlog/hono";
import { createFactory } from "hono/factory";

export type AppEnv = {
	Variables: EvlogVariables["Variables"] & {
		authSession: Session | null;
		orgId: string | null;
		user: Session["user"] | null;
	};
};

export type AuthedEnv = {
	Variables: EvlogVariables["Variables"] & {
		authSession: Session;
		orgId: string | null;
		user: Session["user"];
	};
};

export type OrgEnv = {
	Variables: EvlogVariables["Variables"] & {
		authSession: Session;
		orgId: string;
		user: Session["user"];
	};
};

export const factory = createFactory<AppEnv>();
