"use client";

import {
	Sidebar,
	SidebarContent,
	SidebarFooter,
	SidebarHeader,
	SidebarRail,
} from "@godamse/ui/components/sidebar";
import {
	BoxesIcon,
	ClipboardListIcon,
	LayoutDashboardIcon,
	PackageIcon,
	ReceiptIcon,
	UsersIcon,
	WarehouseIcon,
} from "lucide-react";
import type * as React from "react";
import type { OwnerNavItem } from "@/components/owner/sidebar/nav-main";
import { NavMain } from "@/components/owner/sidebar/nav-main";
import { NavUser } from "@/components/owner/sidebar/nav-user";
import { TeamSwitcher } from "@/components/owner/sidebar/team-switcher";

const OWNER_NAV_ITEMS: OwnerNavItem[] = [
	{
		title: "Overview",
		url: "/owner/dashboard",
		icon: <LayoutDashboardIcon />,
	},
	{
		title: "Warehouses",
		url: "/owner/warehouses",
		icon: <WarehouseIcon />,
		items: [
			{
				title: "All Warehouses",
				url: "/owner/warehouses",
			},
			{
				title: "Stock Transfers",
				url: "/owner/transfers",
			},
		],
	},
	{
		title: "Master Data",
		url: "/owner/products",
		icon: <PackageIcon />,
		items: [
			{
				title: "Products",
				url: "/owner/products",
			},
			{
				title: "Suppliers",
				url: "/owner/suppliers",
			},
			{
				title: "Customers (Shops)",
				url: "/owner/customers",
			},
		],
	},
	{
		title: "Purchases & FIFO",
		url: "/owner/purchases",
		icon: <BoxesIcon />,
		items: [
			{
				title: "Purchase Batches",
				url: "/owner/purchases",
			},
		],
	},
	{
		title: "Staff & Team",
		url: "/owner/employees",
		icon: <UsersIcon />,
		items: [
			{
				title: "Employees",
				url: "/owner/employees",
			},
			{
				title: "Organizations & Invites",
				url: "/owner/organizations",
			},
		],
	},
	{
		title: "Daily Operations",
		url: "/owner/sales",
		icon: <ClipboardListIcon />,
		items: [
			{
				title: "Dispatch & Sales",
				url: "/owner/sales",
			},
			{
				title: "Night Settlements",
				url: "/owner/settlements",
			},
		],
	},
	{
		title: "Finance & Reports",
		url: "/owner/expenses",
		icon: <ReceiptIcon />,
		items: [
			{
				title: "Expenses",
				url: "/owner/expenses",
			},
			{
				title: "Profit & Reports",
				url: "/owner/dashboard",
			},
			{
				title: "Worker View",
				url: "/employee",
			},
		],
	},
];

export function AppSidebar({ ...props }: React.ComponentProps<typeof Sidebar>) {
	return (
		<Sidebar collapsible="icon" {...props}>
			<SidebarHeader>
				<TeamSwitcher />
			</SidebarHeader>
			<SidebarContent>
				<NavMain items={OWNER_NAV_ITEMS} />
			</SidebarContent>
			<SidebarFooter>
				<NavUser />
			</SidebarFooter>
			<SidebarRail />
		</Sidebar>
	);
}
