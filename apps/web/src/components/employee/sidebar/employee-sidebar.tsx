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
	IndianRupeeIcon,
	LayoutDashboardIcon,
	ReceiptIcon,
	WarehouseIcon,
} from "lucide-react";
import type * as React from "react";
import type { OwnerNavItem } from "@/components/owner/sidebar/nav-main";
import { NavMain } from "@/components/owner/sidebar/nav-main";
import { NavUser } from "@/components/owner/sidebar/nav-user";
import { TeamSwitcher } from "@/components/owner/sidebar/team-switcher";
import { useAccess } from "@/hooks/use-access";

export function EmployeeSidebar({
	...props
}: React.ComponentProps<typeof Sidebar>) {
	const { data } = useAccess();
	const access = data?.data;
	const managerWarehouse = access?.assignedWarehouses.find(
		(entry) => entry.role === "MANAGER"
	);

	const navItems: OwnerNavItem[] = [
		{
			title: "My Dashboard",
			url: "/employee",
			icon: <LayoutDashboardIcon />,
		},
		{
			title: "Mera Market Udhar",
			url: "/employee/udhar",
			icon: <IndianRupeeIcon />,
		},
		{
			title: "My Bills",
			url: "/employee/bills",
			icon: <ReceiptIcon />,
		},
	];

	if (managerWarehouse) {
		navItems.push({
			title: `Warehouse (${managerWarehouse.warehouseCode || managerWarehouse.warehouseName})`,
			url: `/warehouse/${managerWarehouse.warehouseId}`,
			icon: <WarehouseIcon />,
		});
	}

	if (access?.isOwnerOrAdmin) {
		navItems.push({
			title: "Owner Portal",
			url: "/owner/dashboard",
			icon: <ArrowLeftIcon />,
		});
	}

	return (
		<Sidebar collapsible="icon" {...props}>
			<SidebarHeader>
				<TeamSwitcher />
			</SidebarHeader>
			<SidebarContent>
				<NavMain items={navItems} label="Worker Workspace" />
			</SidebarContent>
			<SidebarFooter>
				<NavUser />
			</SidebarFooter>
			<SidebarRail />
		</Sidebar>
	);
}
