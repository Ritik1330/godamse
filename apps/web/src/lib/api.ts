import { getApiBaseUrl } from "./api-url";

export type ApiValidationIssue = {
	message: string;
	path: string;
};

export type ApiPaginationMeta = {
	hasNextPage: boolean;
	hasPrevPage: boolean;
	limit: number;
	page: number;
	pages: number;
	total: number;
};

export type ApiSuccess<T> = {
	data: T;
	message: string;
	status: number;
	success: true;
};

export type ApiPaginated<T> = {
	data: T[];
	message: string;
	pagination: ApiPaginationMeta;
	status: number;
	success: true;
};

export type ApiErrorBody = {
	code?: string;
	details?: ApiValidationIssue[];
	message?: string;
	status?: number;
	success?: false;
};

export class ApiClientError extends Error {
	readonly code: string;
	readonly details?: ApiValidationIssue[];
	readonly status: number;

	constructor(
		message: string,
		status: number,
		code = "INTERNAL_ERROR",
		details?: ApiValidationIssue[]
	) {
		super(message);
		this.name = "ApiClientError";
		this.status = status;
		this.code = code;
		this.details = details;
	}
}

type QueryValue = boolean | number | string | null | undefined;

type RequestOptions = {
	body?: unknown;
	headers?: HeadersInit;
	method?: "DELETE" | "GET" | "PATCH" | "POST" | "PUT";
	query?: Record<string, QueryValue>;
	signal?: AbortSignal;
};

const buildUrl = (path: string, query?: Record<string, QueryValue>): string => {
	const base = `${getApiBaseUrl()}/v1`;
	const normalizedPath = path.startsWith("/") ? path : `/${path}`;
	const url = new URL(`${base}${normalizedPath}`);

	if (query) {
		for (const [key, value] of Object.entries(query)) {
			if (value !== undefined && value !== null && value !== "") {
				url.searchParams.set(key, String(value));
			}
		}
	}

	return url.toString();
};

const parseJsonSafe = async (response: Response): Promise<unknown> => {
	const text = await response.text();
	if (!text) {
		return null;
	}

	try {
		return JSON.parse(text) as unknown;
	} catch {
		return null;
	}
};

const isRecord = (value: unknown): value is Record<string, unknown> =>
	typeof value === "object" && value !== null;

const apiRequest = async <TResponse>(
	path: string,
	options: RequestOptions = {}
): Promise<TResponse> => {
	const headers = new Headers(options.headers);
	let body: BodyInit | undefined;

	if (options.body !== undefined) {
		headers.set("Content-Type", "application/json");
		body = JSON.stringify(options.body);
	}

	const response = await fetch(buildUrl(path, options.query), {
		method: options.method ?? "GET",
		credentials: "include",
		headers,
		body,
		signal: options.signal,
	});

	const payload = await parseJsonSafe(response);

	if (!response.ok) {
		const errorBody = isRecord(payload) ? (payload as ApiErrorBody) : undefined;
		throw new ApiClientError(
			errorBody?.message ?? response.statusText ?? "Request failed",
			errorBody?.status ?? response.status,
			errorBody?.code ?? "HTTP_ERROR",
			errorBody?.details
		);
	}

	return payload as TResponse;
};

export const apiClient = {
	get: <T>(
		path: string,
		query?: Record<string, QueryValue>,
		signal?: AbortSignal
	) => apiRequest<T>(path, { method: "GET", query, signal }),
	post: <T>(path: string, body?: unknown) =>
		apiRequest<T>(path, { method: "POST", body }),
	patch: <T>(path: string, body?: unknown) =>
		apiRequest<T>(path, { method: "PATCH", body }),
	put: <T>(path: string, body?: unknown) =>
		apiRequest<T>(path, { method: "PUT", body }),
	delete: <T>(path: string) => apiRequest<T>(path, { method: "DELETE" }),
};
