import mongoose from "mongoose";
import type { DatabaseConfig } from "./config";

export async function createDb(env: DatabaseConfig) {
	await mongoose.connect(env.DATABASE_URL, { dbName: env.DATABASE_NAME });
	return mongoose.connection.getClient().db(env.DATABASE_NAME);
}

export type Database = Awaited<ReturnType<typeof createDb>>;
