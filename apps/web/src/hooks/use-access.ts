import { useQuery } from "@tanstack/react-query";
import { accessService } from "@/services/access.service";

export const accessQueryKeys = {
	all: ["access"] as const,
};

export const useAccess = (enabled = true) =>
	useQuery({
		queryKey: accessQueryKeys.all,
		queryFn: ({ signal }) => accessService.get(signal),
		staleTime: 30_000,
		enabled,
	});
