"use client";

import {
	Avatar,
	AvatarFallback,
	AvatarImage,
} from "@godamse/ui/components/avatar";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@godamse/ui/components/dropdown-menu";
import {
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	useSidebar,
} from "@godamse/ui/components/sidebar";
import { Skeleton } from "@godamse/ui/components/skeleton";
import { useQueryClient } from "@tanstack/react-query";
import { Building2Icon, ChevronsUpDownIcon, LogOutIcon } from "lucide-react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { toast } from "sonner";
import { authClient } from "@/lib/auth-client";

const WHITESPACE_REGEX = /\s+/u;

const getInitials = (name: string): string => {
	const parts = name.trim().split(WHITESPACE_REGEX).filter(Boolean);
	if (parts.length === 0) {
		return "U";
	}

	const first = parts[0]?.[0] ?? "";
	const second = parts.length > 1 ? (parts[1]?.[0] ?? "") : "";
	return `${first}${second}`.toUpperCase();
};

export function NavUser() {
	const { isMobile } = useSidebar();
	const router = useRouter();
	const queryClient = useQueryClient();
	const { data: session, isPending } = authClient.useSession();

	const handleSignOut = async () => {
		const { error } = await authClient.signOut();
		if (error) {
			toast.error(error.message ?? "Failed to sign out");
			return;
		}

		queryClient.clear();
		router.push("/login");
		router.refresh();
	};

	if (isPending) {
		return <Skeleton className="h-12 w-full" />;
	}

	if (!session?.user) {
		return null;
	}

	const { user } = session;
	const initials = getInitials(user.name);
	const avatarSrc = user.image ?? undefined;

	return (
		<SidebarMenu>
			<SidebarMenuItem>
				<DropdownMenu>
					<DropdownMenuTrigger
						render={
							<SidebarMenuButton className="aria-expanded:bg-muted" size="lg" />
						}
					>
						<Avatar>
							<AvatarImage alt={user.name} src={avatarSrc} />
							<AvatarFallback>{initials}</AvatarFallback>
						</Avatar>
						<div className="grid flex-1 text-left text-sm leading-tight">
							<span className="truncate font-medium">{user.name}</span>
							<span className="truncate text-xs">{user.email}</span>
						</div>
						<ChevronsUpDownIcon className="ml-auto size-4" />
					</DropdownMenuTrigger>
					<DropdownMenuContent
						align="end"
						className="min-w-56"
						side={isMobile ? "bottom" : "right"}
						sideOffset={4}
					>
						<DropdownMenuGroup>
							<DropdownMenuLabel className="p-0 font-normal">
								<div className="flex items-center gap-2 px-1 py-1.5 text-left text-sm">
									<Avatar>
										<AvatarImage alt={user.name} src={avatarSrc} />
										<AvatarFallback>{initials}</AvatarFallback>
									</Avatar>
									<div className="grid flex-1 text-left text-sm leading-tight">
										<span className="truncate font-medium">{user.name}</span>
										<span className="truncate text-xs">{user.email}</span>
									</div>
								</div>
							</DropdownMenuLabel>
						</DropdownMenuGroup>
						<DropdownMenuSeparator />
						<DropdownMenuGroup>
							<DropdownMenuItem
								onClick={() => router.push("/owner/organizations" as Route)}
							>
								<Building2Icon />
								Workspace & Stores
							</DropdownMenuItem>
						</DropdownMenuGroup>
						<DropdownMenuSeparator />
						<DropdownMenuItem onClick={handleSignOut} variant="destructive">
							<LogOutIcon />
							Log out
						</DropdownMenuItem>
					</DropdownMenuContent>
				</DropdownMenu>
			</SidebarMenuItem>
		</SidebarMenu>
	);
}
