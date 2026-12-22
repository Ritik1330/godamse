import { createEvlog } from "evlog/next";
import { createInstrumentation } from "evlog/next/instrumentation/create";
import { createFsDrain } from "evlog/fs";



export const { withEvlog, useLogger, log, createError } = createEvlog({
  service: "godamse-web",
  drain: process.env.NODE_ENV === "production" ? undefined : createFsDrain(),
});

export const { register, onRequestError } = createInstrumentation({
  service: "godamse-web",
});
