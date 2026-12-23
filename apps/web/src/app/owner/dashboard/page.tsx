"use client";

import { Button } from "@godamse/ui/components/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@godamse/ui/components/card";
import {
	Building2Icon,
	PackageIcon,
	PlusIcon,
	UsersIcon,
	WarehouseIcon,
} from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { authClient } from "@/lib/auth-client";

const QUICK_LINKS = [
	{
		title: "Warehouses",
		description: "Manage stores, godowns, and stock transfers.",
		href: "/owner/warehouses",
		icon: WarehouseIcon,
	},
	{
		title: "Products",
		description: "Catalog, pack units, bottles per case, and GST rates.",
		href: "/owner/products",
		icon: PackageIcon,
	},
	{
		title: "Employees",
		description: "Staff accounts, warehouse mapping, and transfers.",
		href: "/owner/employees",
		icon: UsersIcon,
	},
] as const;

export default function DashboardPage() {
	const { data: session } = authClient.useSession();
	const { data: activeOrg } = authClient.useActiveOrganization();

	if (!activeOrg) {
		return (
			<Card className="mx-auto mt-10 max-w-lg">
				<CardHeader>
					<CardTitle className="flex items-center gap-2">
						<Building2Icon className="size-5" />
						No Active Organization
					</CardTitle>
					<CardDescription>
						Create or select a distribution store to start managing warehouses,
						stock, and sales.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<Link href={"/owner/organizations" as Route}>
						<Button type="button">
							<PlusIcon className="mr-1.5 size-4" />
							Setup Organization
						</Button>
					</Link>
				</CardContent>
			</Card>
		);
	}

	return (
		<div className="space-y-6">
			<div className="flex flex-wrap items-center justify-between gap-4">
				<div>
					<h1 className="text-2xl font-bold">{activeOrg.name}</h1>
					<p className="text-muted-foreground text-sm">
						Welcome back, {session?.user.name ?? "Owner"} — org-level overview
					</p>
				</div>
				<Link href={"/owner/organizations" as Route}>
					<Button type="button" variant="outline">
						<Building2Icon className="mr-1.5 size-4" />
						Manage Organizations
					</Button>
				</Link>
			</div>

			<div className="grid gap-4 md:grid-cols-3">
				{QUICK_LINKS.map((item) => {
					const Icon = item.icon;
					return (
						<Link href={item.href as Route} key={item.title}>
							<Card className="hover:bg-muted/50 h-full transition-colors">
								<CardHeader>
									<CardTitle className="flex items-center gap-2 text-base">
										<Icon className="size-4" />
										{item.title}
									</CardTitle>
									<CardDescription>{item.description}</CardDescription>
								</CardHeader>
							</Card>
						</Link>
					);
				})}
			</div>
		</div>
	);
}
