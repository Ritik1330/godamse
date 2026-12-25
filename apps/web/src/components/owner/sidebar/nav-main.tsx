"use client";

import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "@godamse/ui/components/collapsible";
import {
	SidebarGroup,
	SidebarGroupLabel,
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	SidebarMenuSub,
	SidebarMenuSubButton,
	SidebarMenuSubItem,
} from "@godamse/ui/components/sidebar";
import { ChevronRightIcon } from "lucide-react";
import type { Route } from "next";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { ReactNode } from "react";

export type OwnerNavItem = {
	icon?: ReactNode;
	items?: {
		title: string;
		url: string;
	}[];
	title: string;
	url: string;
};

type NavMainProps = {
	items: OwnerNavItem[];
	label?: string;
};

export function NavMain({ items, label = "Owner Workspace" }: NavMainProps) {
	const pathname = usePathname();

	return (
		<SidebarGroup>
			<SidebarGroupLabel>{label}</SidebarGroupLabel>
			<SidebarMenu>
				{items.map((item) => {
					const hasChildren = item.items && item.items.length > 0;
					const isItemActive =
						pathname === item.url ||
						(item.items?.some((sub) => pathname.startsWith(sub.url)) ?? false);

					if (!hasChildren) {
						return (
							<SidebarMenuItem key={item.title}>
								<SidebarMenuButton
									isActive={isItemActive}
									render={<Link href={item.url as Route} />}
									tooltip={item.title}
								>
									{item.icon}
									<span>{item.title}</span>
								</SidebarMenuButton>
							</SidebarMenuItem>
						);
					}

					return (
						<Collapsible
							className="group/collapsible"
							defaultOpen={isItemActive}
							key={item.title}
							render={<SidebarMenuItem />}
						>
							<CollapsibleTrigger
								render={<SidebarMenuButton tooltip={item.title} />}
							>
								{item.icon}
								<span>{item.title}</span>
								<ChevronRightIcon className="ml-auto transition-transform duration-200 group-data-open/collapsible:rotate-90" />
							</CollapsibleTrigger>
							<CollapsibleContent>
								<SidebarMenuSub>
									{item.items?.map((subItem) => {
										const isSubActive = pathname === subItem.url;
										return (
											<SidebarMenuSubItem key={subItem.title}>
												<SidebarMenuSubButton
													isActive={isSubActive}
													render={<Link href={subItem.url as Route} />}
												>
													<span>{subItem.title}</span>
												</SidebarMenuSubButton>
											</SidebarMenuSubItem>
										);
									})}
								</SidebarMenuSub>
							</CollapsibleContent>
						</Collapsible>
					);
				})}
			</SidebarMenu>
		</SidebarGroup>
	);
}
