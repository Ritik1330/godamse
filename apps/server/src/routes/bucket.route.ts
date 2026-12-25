import {
	closeBucketHandler,
	dispatchBucketHandler,
	getBucketHandler,
	listBucketsHandler,
} from "../controllers/bucket.controller";
import { factory } from "../lib/factory";

export const bucketRoutes = factory
	.createApp()
	.get("/", listBucketsHandler)
	.get("/:id", getBucketHandler)
	.post("/dispatch", dispatchBucketHandler)
	.post("/:id/close", closeBucketHandler);
