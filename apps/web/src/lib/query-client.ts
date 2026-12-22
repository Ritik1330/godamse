import { QueryClient } from "@tanstack/react-query";

const DEFAULT_STALE_TIME_MS = 60 * 1000;

export const makeQueryClient = (): QueryClient =>
	new QueryClient({
		defaultOptions: {
			queries: {
				staleTime: DEFAULT_STALE_TIME_MS,
				refetchOnWindowFocus: false,
			},
		},
	});

let browserQueryClient: QueryClient | undefined;

export const getQueryClient = (): QueryClient => {
	if (typeof window === "undefined") {
		return makeQueryClient();
	}

	if (!browserQueryClient) {
		browserQueryClient = makeQueryClient();
	}

	return browserQueryClient;
};
