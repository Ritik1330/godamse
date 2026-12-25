import { getAccessHandler } from "../controllers/access.controller";
import { factory } from "../lib/factory";

export const accessRoutes = factory.createApp().get("/", getAccessHandler);
