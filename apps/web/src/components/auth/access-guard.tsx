"use client";

import { Skeleton } from "@godamse/ui/components/skeleton";
import type { Route } from "next";
import { usePathname, useRouter } from "next/navigation";
import type { ReactNode } from "react";
import { useEffect } from "react";
import { useAccess } from "@/hooks/use-access";

type AccessGuardProps = {
	allow: "owner" | "warehouse";
	children: ReactNode;
	warehouseId?: string;
};

export function AccessGuard({
	allow,
	children,
	warehouseId,
}: AccessGuardProps) {
	const router = useRouter();
	const pathname = usePathname();
	const { data, isPending } = useAccess();
	const access = data?.data;

	const isOrganizationsPage = pathname === "/owner/organizations";
	let isAllowed = false;

	if (access) {
		if (allow === "owner") {
			isAllowed =
				access.isOwnerOrAdmin || (isOrganizationsPage && !access.orgId);
		} else {
			const isManagerOfWarehouse = access.assignedWarehouses.some(
				(entry) => entry.warehouseId === warehouseId && entry.role === "MANAGER"
			);
			isAllowed = access.isOwnerOrAdmin || isManagerOfWarehouse;
		}
	}

	useEffect(() => {
		if (isPending || !access || isAllowed) {
			return;
		}
		router.replace(access.defaultRedirect as Route);
	}, [access, isAllowed, isPending, router]);

	if (isPending || !access || !isAllowed) {
		return (
			<div className="space-y-4 p-4">
				<Skeleton className="h-24 w-full" />
				<Skeleton className="h-64 w-full" />
			</div>
		);
	}

	return <>{children}</>;
}
