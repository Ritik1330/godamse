import type { EvlogVariables } from "evlog/hono";
import { createFactory } from "hono/factory";

export const factory = createFactory<EvlogVariables>();
