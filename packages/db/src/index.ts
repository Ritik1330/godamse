import mongoose from "mongoose";
import type { DatabaseConfig } from "./config";

type MongooseCache = {
	conn: typeof mongoose | null;
	promise: Promise<typeof mongoose> | null;
};

type GlobalWithMongoose = typeof globalThis & {
	__godamseMongooseCache?: MongooseCache;
};

const SERVERLESS_MAX_POOL_SIZE = 8;
const SERVER_SELECTION_TIMEOUT_MS = 5000;

const globalWithMongoose = globalThis as GlobalWithMongoose;

const getCache = (): MongooseCache => {
	if (!globalWithMongoose.__godamseMongooseCache) {
		globalWithMongoose.__godamseMongooseCache = {
			conn: null,
			promise: null,
		};
	}

	return globalWithMongoose.__godamseMongooseCache;
};

export const connectMongoose = async (
	env: DatabaseConfig
): Promise<typeof mongoose> => {
	const cache = getCache();

	if (cache.conn && mongoose.connection.readyState === 1) {
		return cache.conn;
	}

	if (!cache.promise) {
		cache.promise = mongoose
			.connect(env.DATABASE_URL, {
				dbName: env.DATABASE_NAME,
				maxPoolSize: SERVERLESS_MAX_POOL_SIZE,
				serverSelectionTimeoutMS: SERVER_SELECTION_TIMEOUT_MS,
			})
			.catch((error) => {
				cache.promise = null;
				throw error;
			});
	}

	cache.conn = await cache.promise;
	return cache.conn;
};

export async function createDb(env: DatabaseConfig) {
	const instance = await connectMongoose(env);
	return instance.connection.getClient().db(env.DATABASE_NAME);
}

export { type ClientSession, default as mongoose } from "mongoose";
export type Database = Awaited<ReturnType<typeof createDb>>;
