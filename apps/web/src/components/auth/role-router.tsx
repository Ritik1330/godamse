"use client";

import { Skeleton } from "@godamse/ui/components/skeleton";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { useAccess } from "@/hooks/use-access";

export function RoleRouter() {
	const router = useRouter();
	const { data, isError, isPending } = useAccess();
	const target = data?.data.defaultRedirect;

	useEffect(() => {
		if (isPending) {
			return;
		}
		if (target) {
			router.replace(target as Route);
			return;
		}
		if (isError) {
			router.replace("/login" as Route);
		}
	}, [isError, isPending, router, target]);

	return (
		<div className="mx-auto max-w-md space-y-4 p-8">
			<Skeleton className="h-12 w-full" />
			<Skeleton className="h-40 w-full" />
		</div>
	);
}
