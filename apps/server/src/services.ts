import { ENV } from "./env.server";
import { createDb } from "@godamse/db";
import { createAuth } from "@godamse/auth";

export const db = await createDb(ENV);
export const auth = createAuth(ENV, db);
