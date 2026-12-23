import type { EvlogVariables } from "evlog/hono";
import type { Context } from "hono";
import { HTTPException } from "hono/http-exception";
import type { ContentfulStatusCode } from "hono/utils/http-status";
import { ZodError } from "zod";
import { ENV } from "./env.server";

export type ApiErrorCode =
	| "DATABASE_UNAVAILABLE"
	| "DUPLICATE_KEY"
	| "HTTP_ERROR"
	| "INTERNAL_ERROR"
	| "INVALID_FIELD"
	| "INVALID_JSON"
	| "NOT_FOUND"
	| "PAYLOAD_TOO_LARGE"
	| "REQUEST_TIMEOUT"
	| "VALIDATION_ERROR";

type ValidationIssue = {
	message: string;
	path: string;
};

type ErrorBody = {
	code: ApiErrorCode;
	debug?: {
		name: string;
		stack?: string;
	};
	details?: ValidationIssue[];
	message: string;
	status: ContentfulStatusCode;
	success: false;
};

type ResolvedError = {
	code: ApiErrorCode;
	details?: ValidationIssue[];
	message: string;
	status: ContentfulStatusCode;
};

type ErrorLike = {
	code?: unknown;
	errors?: Record<string, { message?: unknown }>;
	keyValue?: Record<string, unknown>;
	name?: unknown;
	path?: unknown;
	status?: unknown;
	statusCode?: unknown;
	value?: unknown;
};

const MIN_ERROR_STATUS = 400;
const MAX_ERROR_STATUS = 599;
const MONGO_DUPLICATE_KEY_CODE = 11_000;

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null;

const toValidErrorStatus = (value: unknown): ContentfulStatusCode => {
	if (
		typeof value === "number" &&
		Number.isInteger(value) &&
		value >= MIN_ERROR_STATUS &&
		value <= MAX_ERROR_STATUS
	) {
		return value as ContentfulStatusCode;
	}

	return 500;
};

const buildErrorBody = (
	resolved: ResolvedError,
	err?: Error,
	includeDebug = false
): ErrorBody => {
	const body: ErrorBody = {
		success: false,
		status: resolved.status,
		code: resolved.code,
		message: resolved.message,
	};

	if (resolved.details !== undefined) {
		body.details = resolved.details;
	}

	if (includeDebug && err) {
		body.debug = {
			name: err.name,
			stack: err.stack,
		};
	}

	return body;
};

const formatZodError = (err: ZodError): ResolvedError => {
	const details = err.issues.map((issue) => ({
		path: issue.path.join(".") || "field",
		message: issue.message,
	}));
	const summary = details
		.map((item) => `${item.path}: ${item.message}`)
		.join(", ");

	return {
		status: 400,
		code: "VALIDATION_ERROR",
		message: `Validation failed: ${summary}`,
		details,
	};
};

const formatStandardIssues = (
	cause: unknown
): ValidationIssue[] | undefined => {
	if (!(isRecord(cause) && Array.isArray(cause.issues))) {
		return undefined;
	}

	const issues: ValidationIssue[] = [];
	for (const issue of cause.issues) {
		if (!isRecord(issue) || typeof issue.message !== "string") {
			continue;
		}

		const segments: string[] = [];
		if (Array.isArray(issue.path)) {
			for (const segment of issue.path) {
				if (isRecord(segment) && "key" in segment) {
					segments.push(String(segment.key));
				} else {
					segments.push(String(segment));
				}
			}
		}

		issues.push({
			path: segments.length > 0 ? segments.join(".") : "field",
			message: issue.message,
		});
	}

	return issues.length > 0 ? issues : undefined;
};

const handleDuplicateKey = (error: ErrorLike): ResolvedError => {
	const keyValue = isRecord(error.keyValue) ? error.keyValue : undefined;
	const field = keyValue ? (Object.keys(keyValue)[0] ?? "field") : "field";

	return {
		status: 409,
		code: "DUPLICATE_KEY",
		message: `${field} already exists`,
	};
};

const handleValidationError = (error: ErrorLike): ResolvedError => {
	if (!isRecord(error.errors)) {
		return {
			status: 400,
			code: "VALIDATION_ERROR",
			message: "Validation failed",
		};
	}

	const messages: string[] = [];
	for (const entry of Object.values(error.errors)) {
		if (isRecord(entry) && typeof entry.message === "string") {
			messages.push(entry.message);
		}
	}

	return {
		status: 400,
		code: "VALIDATION_ERROR",
		message: messages.length > 0 ? messages.join(". ") : "Validation failed",
	};
};

const handleCastError = (error: ErrorLike): ResolvedError => {
	const path = typeof error.path === "string" ? error.path : "field";
	return {
		status: 400,
		code: "INVALID_FIELD",
		message: `Invalid ${path}`,
	};
};

const namedHandlers: Record<string, (error: ErrorLike) => ResolvedError> = {
	CastError: handleCastError,
	ValidationError: handleValidationError,
	PayloadTooLargeError: () => ({
		status: 413,
		code: "PAYLOAD_TOO_LARGE",
		message: "Request payload too large",
	}),
	TimeoutError: () => ({
		status: 408,
		code: "REQUEST_TIMEOUT",
		message: "Request timeout",
	}),
	SyntaxError: () => ({
		status: 400,
		code: "INVALID_JSON",
		message: "Invalid JSON syntax",
	}),
	MongoNetworkError: () => ({
		status: 503,
		code: "DATABASE_UNAVAILABLE",
		message: "Database connection failed",
	}),
};

const resolveError = (err: Error): ResolvedError => {
	if (err instanceof ZodError) {
		return formatZodError(err);
	}

	const error = err as ErrorLike;

	if (error.code === MONGO_DUPLICATE_KEY_CODE) {
		return handleDuplicateKey(error);
	}

	const handler =
		typeof error.name === "string" ? namedHandlers[error.name] : undefined;

	if (handler) {
		return handler(error);
	}

	return {
		status: toValidErrorStatus(error.status ?? error.statusCode),
		code: "INTERNAL_ERROR",
		message: "Internal Server Error",
	};
};

export const globalErrorHandler = (err: Error, c: Context<EvlogVariables>) => {
	const log = c.get("log");

	if (err instanceof HTTPException) {
		const status = toValidErrorStatus(err.status);
		const issues = formatStandardIssues(err.cause);

		if (issues) {
			const summary = issues
				.map((item) => `${item.path}: ${item.message}`)
				.join(", ");
			log?.error(err, { status, code: "VALIDATION_ERROR" });

			return c.json(
				buildErrorBody({
					status,
					code: "VALIDATION_ERROR",
					message: `Validation failed: ${summary}`,
					details: issues,
				}),
				status
			);
		}

		log?.error(err, { status, code: "HTTP_ERROR" });

		if (err.res) {
			return err.getResponse();
		}

		return c.json(
			buildErrorBody({
				status,
				code: "HTTP_ERROR",
				message: err.message,
			}),
			status
		);
	}

	const resolved = resolveError(err);
	const isDev = ENV.NODE_ENV === "development";

	log?.error(err, { status: resolved.status, code: resolved.code });

	return c.json(
		buildErrorBody(
			isDev ? { ...resolved, message: err.message } : resolved,
			err,
			isDev
		),
		resolved.status
	);
};

export const notFoundHandler = (c: Context<EvlogVariables>) =>
	c.json(
		buildErrorBody({
			status: 404,
			code: "NOT_FOUND",
			message: `Route ${c.req.path} not found`,
		}),
		404
	);
