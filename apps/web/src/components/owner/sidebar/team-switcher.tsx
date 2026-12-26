"use client";

import { Button } from "@godamse/ui/components/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "@godamse/ui/components/dialog";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuGroup,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "@godamse/ui/components/dropdown-menu";
import { Input } from "@godamse/ui/components/input";
import { Label } from "@godamse/ui/components/label";
import {
	SidebarMenu,
	SidebarMenuButton,
	SidebarMenuItem,
	useSidebar,
} from "@godamse/ui/components/sidebar";
import { Skeleton } from "@godamse/ui/components/skeleton";
import { useQueryClient } from "@tanstack/react-query";
import {
	Building2Icon,
	CheckIcon,
	ChevronsUpDownIcon,
	PlusIcon,
	Settings2Icon,
} from "lucide-react";
import type { Route } from "next";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import z from "zod";
import { authClient } from "@/lib/auth-client";

const SLUG_NON_ALNUM = /[^a-z0-9]+/gu;
const SLUG_EDGE_HYPHENS = /^-+|-+$/gu;

const toSlug = (value: string): string =>
	value
		.toLowerCase()
		.trim()
		.replace(SLUG_NON_ALNUM, "-")
		.replace(SLUG_EDGE_HYPHENS, "");

const createOrgSchema = z.object({
	name: z.string().trim().min(2, "Organization name must be at least 2 chars"),
	slug: z
		.string()
		.trim()
		.min(2, "Slug must be at least 2 chars")
		.regex(/^[a-z0-9-]+$/u, "Only lowercase letters, numbers, and hyphens"),
});

export function TeamSwitcher() {
	const { isMobile } = useSidebar();
	const router = useRouter();
	const queryClient = useQueryClient();
	const {
		data: organizations,
		isPending: isOrgsPending,
		refetch: refetchOrganizations,
	} = authClient.useListOrganizations();
	const {
		data: activeOrg,
		isPending: isActivePending,
		refetch: refetchActiveOrg,
	} = authClient.useActiveOrganization();

	const [isCreateOpen, setIsCreateOpen] = useState(false);
	const [orgName, setOrgName] = useState("");
	const [orgSlug, setOrgSlug] = useState("");
	const [isSlugEdited, setIsSlugEdited] = useState(false);
	const [isCreating, setIsCreating] = useState(false);

	const handleSwitch = async (organizationId: string) => {
		if (organizationId === activeOrg?.id) {
			return;
		}

		const { error } = await authClient.organization.setActive({
			organizationId,
		});

		if (error) {
			toast.error(error.message ?? "Failed to switch organization");
			return;
		}

		queryClient.clear();
		await refetchActiveOrg();
		router.push("/dashboard" as Route);
		router.refresh();
		toast.success("Organization switched");
	};

	const handleCreateOrg = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		const parsed = createOrgSchema.safeParse({ name: orgName, slug: orgSlug });

		if (!parsed.success) {
			toast.error(
				parsed.error.issues[0]?.message ?? "Invalid organization data"
			);
			return;
		}

		setIsCreating(true);
		const { data, error } = await authClient.organization.create({
			name: parsed.data.name,
			slug: parsed.data.slug,
		});
		setIsCreating(false);

		if (error) {
			toast.error(error.message ?? "Failed to create organization");
			return;
		}

		if (data?.id) {
			await authClient.organization.setActive({ organizationId: data.id });
		}

		setOrgName("");
		setOrgSlug("");
		setIsSlugEdited(false);
		setIsCreateOpen(false);
		queryClient.clear();
		await Promise.all([refetchOrganizations(), refetchActiveOrg()]);
		router.push("/dashboard" as Route);
		router.refresh();
		toast.success("Organization created and activated");
	};

	if (isOrgsPending || isActivePending) {
		return <Skeleton className="h-12 w-full" />;
	}

	const activeName = activeOrg?.name ?? "Select Store";
	const activeSub = activeOrg?.slug ?? "No active org";

	return (
		<>
			<SidebarMenu>
				<SidebarMenuItem>
					<DropdownMenu>
						<DropdownMenuTrigger
							render={
								<SidebarMenuButton
									className="data-open:bg-sidebar-accent data-open:text-sidebar-accent-foreground"
									size="lg"
								/>
							}
						>
							<div className="bg-sidebar-primary text-sidebar-primary-foreground flex aspect-square size-8 items-center justify-center rounded-lg">
								<Building2Icon className="size-4" />
							</div>
							<div className="grid flex-1 text-left text-sm leading-tight">
								<span className="truncate font-medium">{activeName}</span>
								<span className="truncate text-xs">{activeSub}</span>
							</div>
							<ChevronsUpDownIcon className="ml-auto" />
						</DropdownMenuTrigger>
						<DropdownMenuContent
							align="start"
							className="w-60"
							side={isMobile ? "bottom" : "right"}
							sideOffset={4}
						>
							<DropdownMenuGroup>
								<DropdownMenuLabel className="text-muted-foreground text-xs">
									Organizations
								</DropdownMenuLabel>
								{organizations && organizations.length > 0 ? (
									organizations.map((org) => {
										const isCurrent = org.id === activeOrg?.id;
										return (
											<DropdownMenuItem
												className="gap-2 p-2"
												key={org.id}
												onClick={() => handleSwitch(org.id)}
											>
												<div className="flex size-6 items-center justify-center rounded-md border">
													<Building2Icon className="size-3.5" />
												</div>
												<span className="flex-1 truncate">{org.name}</span>
												{isCurrent ? (
													<CheckIcon className="text-primary size-4" />
												) : null}
											</DropdownMenuItem>
										);
									})
								) : (
									<DropdownMenuItem disabled>
										No organizations yet
									</DropdownMenuItem>
								)}
							</DropdownMenuGroup>
							<DropdownMenuSeparator />
							<DropdownMenuGroup>
								<DropdownMenuItem
									className="gap-2 p-2"
									onClick={() => setIsCreateOpen(true)}
								>
									<div className="flex size-6 items-center justify-center rounded-md border bg-transparent">
										<PlusIcon className="size-4" />
									</div>
									<span className="font-medium">Add new organization</span>
								</DropdownMenuItem>
								<DropdownMenuItem
									className="gap-2 p-2"
									onClick={() => router.push("/owner/organizations" as Route)}
								>
									<div className="flex size-6 items-center justify-center rounded-md border bg-transparent">
										<Settings2Icon className="size-3.5" />
									</div>
									<span className="text-muted-foreground">
										Manage & invite members
									</span>
								</DropdownMenuItem>
							</DropdownMenuGroup>
						</DropdownMenuContent>
					</DropdownMenu>
				</SidebarMenuItem>
			</SidebarMenu>

			<Dialog onOpenChange={setIsCreateOpen} open={isCreateOpen}>
				<DialogContent>
					<DialogHeader>
						<DialogTitle>Create Organization</DialogTitle>
						<DialogDescription>
							Add a new distribution store. You will be assigned as owner.
						</DialogDescription>
					</DialogHeader>
					<form className="space-y-4" onSubmit={handleCreateOrg}>
						<div className="space-y-2">
							<Label htmlFor="sidebar-org-name">Store Name</Label>
							<Input
								id="sidebar-org-name"
								onChange={(e) => {
									const nextName = e.target.value;
									setOrgName(nextName);
									if (!isSlugEdited) {
										setOrgSlug(toSlug(nextName));
									}
								}}
								placeholder="e.g. Sharma Campa Distributors"
								value={orgName}
							/>
						</div>
						<div className="space-y-2">
							<Label htmlFor="sidebar-org-slug">Slug</Label>
							<Input
								id="sidebar-org-slug"
								onChange={(e) => {
									setIsSlugEdited(true);
									setOrgSlug(toSlug(e.target.value));
								}}
								placeholder="sharma-campa"
								value={orgSlug}
							/>
						</div>
						<DialogFooter>
							<Button
								onClick={() => setIsCreateOpen(false)}
								type="button"
								variant="outline"
							>
								Cancel
							</Button>
							<Button disabled={isCreating} type="submit">
								{isCreating ? "Creating..." : "Create Organization"}
							</Button>
						</DialogFooter>
					</form>
				</DialogContent>
			</Dialog>
		</>
	);
}
