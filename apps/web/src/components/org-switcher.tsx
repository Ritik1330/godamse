"use client";

import { Button } from "@godamse/ui/components/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@godamse/ui/components/card";
import { Input } from "@godamse/ui/components/input";
import { Label } from "@godamse/ui/components/label";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectTrigger,
	SelectValue,
} from "@godamse/ui/components/select";
import { Skeleton } from "@godamse/ui/components/skeleton";
import { useQueryClient } from "@tanstack/react-query";
import { Building2, Check, MailPlus, Plus } from "lucide-react";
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

const INVITE_ROLE_LABELS: Record<"admin" | "member", string> = {
	member: "Member",
	admin: "Admin",
};

const inviteSchema = z.object({
	email: z.email("Enter a valid email address"),
	role: z.enum(["admin", "member"]),
});

type OrgSwitcherProps = {
	activeOrganizationId: string | null;
	userEmail: string;
	userName: string;
};

export default function OrgSwitcher({
	activeOrganizationId,
	userEmail,
	userName,
}: OrgSwitcherProps) {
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

	const [orgName, setOrgName] = useState("");
	const [orgSlug, setOrgSlug] = useState("");
	const [isSlugEdited, setIsSlugEdited] = useState(false);
	const [isCreating, setIsCreating] = useState(false);
	const [switchingId, setSwitchingId] = useState<string | null>(null);

	const [inviteEmail, setInviteEmail] = useState("");
	const [inviteRole, setInviteRole] = useState<"admin" | "member">("member");
	const [isInviting, setIsInviting] = useState(false);

	const handleNameChange = (value: string) => {
		setOrgName(value);
		if (!isSlugEdited) {
			setOrgSlug(toSlug(value));
		}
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
		queryClient.clear();
		await Promise.all([refetchOrganizations(), refetchActiveOrg()]);
		router.refresh();
		toast.success("Organization created and activated");
	};

	const handleSwitchOrg = async (organizationId: string) => {
		setSwitchingId(organizationId);
		const { error } = await authClient.organization.setActive({
			organizationId,
		});
		setSwitchingId(null);

		if (error) {
			toast.error(error.message ?? "Failed to switch organization");
			return;
		}

		queryClient.clear();
		await refetchActiveOrg();
		router.refresh();
		toast.success("Active organization updated");
	};

	const handleInvite = async (e: React.FormEvent<HTMLFormElement>) => {
		e.preventDefault();
		if (!activeOrg?.id) {
			toast.error("Select an organization first");
			return;
		}

		const parsed = inviteSchema.safeParse({
			email: inviteEmail,
			role: inviteRole,
		});

		if (!parsed.success) {
			toast.error(parsed.error.issues[0]?.message ?? "Invalid invitation data");
			return;
		}

		setIsInviting(true);
		const { error } = await authClient.organization.inviteMember({
			email: parsed.data.email,
			role: parsed.data.role,
			organizationId: activeOrg.id,
		});
		setIsInviting(false);

		if (error) {
			toast.error(error.message ?? "Failed to send invitation");
			return;
		}

		setInviteEmail("");
		toast.success("Invitation created (check server logs in dev for link)");
	};

	const currentOrgId = activeOrg?.id ?? activeOrganizationId;

	if (isOrgsPending || isActivePending) {
		return (
			<div className="space-y-4">
				<Skeleton className="h-32 w-full" />
				<Skeleton className="h-48 w-full" />
			</div>
		);
	}

	return (
		<div className="mx-auto w-full max-w-4xl space-y-6 p-6">
			<div>
				<h1 className="text-2xl font-bold">Workspace Setup</h1>
				<p className="text-muted-foreground text-sm">
					Signed in as {userName} ({userEmail})
				</p>
			</div>

			<div className="grid gap-6 md:grid-cols-2">
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2">
							<Building2 className="h-5 w-5" />
							Your Organizations
						</CardTitle>
						<CardDescription>
							All warehouses, stock, and sales are isolated to the active
							organization.
						</CardDescription>
					</CardHeader>
					<CardContent className="space-y-3">
						{organizations && organizations.length > 0 ? (
							organizations.map((org) => {
								const isActive = org.id === currentOrgId;
								return (
									<div
										className="flex items-center justify-between rounded-md border p-3"
										key={org.id}
									>
										<div>
											<p className="font-medium">{org.name}</p>
											<p className="text-muted-foreground text-xs">
												{org.slug}
											</p>
										</div>
										<Button
											disabled={isActive || switchingId === org.id}
											onClick={() => handleSwitchOrg(org.id)}
											size="sm"
											type="button"
											variant={isActive ? "secondary" : "outline"}
										>
											{isActive ? (
												<>
													<Check className="mr-1 h-4 w-4" />
													Active
												</>
											) : (
												"Switch"
											)}
										</Button>
									</div>
								);
							})
						) : (
							<p className="text-muted-foreground text-sm">
								No organization yet. Create your first distribution store.
							</p>
						)}
					</CardContent>
				</Card>

				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2">
							<Plus className="h-5 w-5" />
							Create Organization
						</CardTitle>
						<CardDescription>
							Create a new tenant store (you will be assigned as owner).
						</CardDescription>
					</CardHeader>
					<CardContent>
						<form className="space-y-4" onSubmit={handleCreateOrg}>
							<div className="space-y-2">
								<Label htmlFor="org-name">Store Name</Label>
								<Input
									id="org-name"
									onChange={(e) => handleNameChange(e.target.value)}
									placeholder="e.g. Sharma Campa Distributors"
									value={orgName}
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="org-slug">Slug</Label>
								<Input
									id="org-slug"
									onChange={(e) => {
										setIsSlugEdited(true);
										setOrgSlug(toSlug(e.target.value));
									}}
									placeholder="sharma-campa"
									value={orgSlug}
								/>
							</div>
							<Button className="w-full" disabled={isCreating} type="submit">
								{isCreating ? "Creating..." : "Create Organization"}
							</Button>
						</form>
					</CardContent>
				</Card>
			</div>

			{activeOrg ? (
				<Card>
					<CardHeader>
						<CardTitle className="flex items-center gap-2">
							<MailPlus className="h-5 w-5" />
							Invite Team Member to {activeOrg.name}
						</CardTitle>
						<CardDescription>
							Invite an admin or manager by email. In development, the invite
							link is logged by the server via evlog.
						</CardDescription>
					</CardHeader>
					<CardContent>
						<form
							className="flex flex-col gap-3 sm:flex-row sm:items-end"
							onSubmit={handleInvite}
						>
							<div className="flex-1 space-y-2">
								<Label htmlFor="invite-email">Email</Label>
								<Input
									id="invite-email"
									onChange={(e) => setInviteEmail(e.target.value)}
									placeholder="manager@example.com"
									type="email"
									value={inviteEmail}
								/>
							</div>
							<div className="space-y-2">
								<Label htmlFor="invite-role">Role</Label>
								<Select
									onValueChange={(value) => {
										setInviteRole(value === "admin" ? "admin" : "member");
									}}
									value={inviteRole}
								>
									<SelectTrigger className="w-32" id="invite-role">
										<SelectValue placeholder="Select role">
											{INVITE_ROLE_LABELS[inviteRole]}
										</SelectValue>
									</SelectTrigger>
									<SelectContent>
										<SelectItem value="member">Member</SelectItem>
										<SelectItem value="admin">Admin</SelectItem>
									</SelectContent>
								</Select>
							</div>
							<Button disabled={isInviting} type="submit">
								{isInviting ? "Sending..." : "Send Invite"}
							</Button>
						</form>
					</CardContent>
				</Card>
			) : null}
		</div>
	);
}
