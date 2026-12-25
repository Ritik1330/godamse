import {
	createCollectionHandler,
	listCollectionsHandler,
} from "../controllers/collection.controller";
import { factory } from "../lib/factory";

export const collectionRoutes = factory
	.createApp()
	.get("/", listCollectionsHandler)
	.post("/", createCollectionHandler);
