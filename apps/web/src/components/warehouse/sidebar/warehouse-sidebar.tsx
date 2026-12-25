"use client";

import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarHeader,
	SidebarRail,
} from "@godamse/ui/components/sidebar";
import {
	ArrowLeftIcon,
	BoxesIcon,
	ClipboardListIcon,
	LayoutDashboardIcon,
	ReceiptIcon,
	UserIcon,
	UsersIcon,
	WalletIcon,
} from "lucide-react";
import type * as React from "react";
import type { OwnerNavItem } from "@/components/owner/sidebar/nav-main";
import { NavMain } from "@/components/owner/sidebar/nav-main";
import { NavUser } from "@/components/owner/sidebar/nav-user";
import { TeamSwitcher } from "@/components/owner/sidebar/team-switcher";
import { useAccess } from "@/hooks/use-access";

type WarehouseSidebarProps = React.ComponentProps<typeof Sidebar> & {
	warehouseId: string;
};

export function WarehouseSidebar({
	warehouseId,
	...props
}: WarehouseSidebarProps) {
	const { data } = useAccess();
	const isOwnerOrAdmin = data?.data.isOwnerOrAdmin ?? false;
	const hasEmployeeProfile = Boolean(data?.data.employeeId);
	const base = `/warehouse/${warehouseId}`;

	const navItems: OwnerNavItem[] = [
		{
			title: "Warehouse Overview",
			url: base,
			icon: <LayoutDashboardIcon />,
		},
		{
			title: "Stock & FIFO",
			url: `${base}/stock`,
			icon: <BoxesIcon />,
		},
		{
			title: "Staff (Active / Past)",
			url: `${base}/employees`,
			icon: <UsersIcon />,
		},
	];

	if (isOwnerOrAdmin) {
		navItems.push(
			{
				title: "Dispatch & Sales",
				url: "/owner/sales",
				icon: <ClipboardListIcon />,
			},
			{
				title: "Night Settlements",
				url: "/owner/settlements",
				icon: <WalletIcon />,
			},
			{
				title: "Expenses",
				url: "/owner/expenses",
				icon: <ReceiptIcon />,
			},
			{
				title: "Back to Owner Portal",
				url: "/owner/dashboard",
				icon: <ArrowLeftIcon />,
			}
		);
	} else if (hasEmployeeProfile) {
		navItems.push({
			title: "My Worker View",
			url: "/employee",
			icon: <UserIcon />,
		});
	}

	return (
		<Sidebar collapsible="icon" {...props}>
			<SidebarHeader>
				<TeamSwitcher />
			</SidebarHeader>
			<SidebarContent>
				<NavMain items={navItems} label="Warehouse Workspace" />
			</SidebarContent>
			<SidebarFooter>
				<NavUser />
			</SidebarFooter>
			<SidebarRail />
		</Sidebar>
	);
}
