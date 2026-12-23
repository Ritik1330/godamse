"use client";

import { Button } from "@godamse/ui/components/button";
import {
	Card,
	CardContent,
	CardDescription,
	CardHeader,
	CardTitle,
} from "@godamse/ui/components/card";
import type { Route } from "next";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { toast } from "sonner";
import Loader from "@/components/loader";
import { authClient } from "@/lib/auth-client";

export default function AcceptInvitationPage() {
	const params = useParams<{ id: string }>();
	const router = useRouter();
	const { data: session, isPending } = authClient.useSession();
	const [isAccepting, setIsAccepting] = useState(false);

	const invitationId = params.id;

	const handleAccept = async () => {
		setIsAccepting(true);
		const { data, error } = await authClient.organization.acceptInvitation({
			invitationId,
		});
		setIsAccepting(false);

		if (error) {
			toast.error(error.message ?? "Could not accept invitation");
			return;
		}

		if (data?.member?.organizationId) {
			await authClient.organization.setActive({
				organizationId: data.member.organizationId,
			});
		}

		toast.success("Invitation accepted");
		router.push("/owner/dashboard" as Route);
		router.refresh();
	};

	if (isPending) {
		return <Loader />;
	}

	if (!session?.user) {
		return (
			<div className="mx-auto mt-16 max-w-md p-6">
				<Card>
					<CardHeader>
						<CardTitle>Sign in to accept invite</CardTitle>
						<CardDescription>
							Sign in or create an account with the invited email address to
							join the organization.
						</CardDescription>
					</CardHeader>
					<CardContent>
						<Link href={`/login?next=/accept-invitation/${invitationId}`}>
							<Button className="w-full" type="button">
								Continue to Sign In
							</Button>
						</Link>
					</CardContent>
				</Card>
			</div>
		);
	}

	return (
		<div className="mx-auto mt-16 max-w-md p-6">
			<Card>
				<CardHeader>
					<CardTitle>Organization Invitation</CardTitle>
					<CardDescription>
						You are signed in as {session.user.email}. Click below to join this
						organization.
					</CardDescription>
				</CardHeader>
				<CardContent>
					<Button
						className="w-full"
						disabled={isAccepting}
						onClick={handleAccept}
						type="button"
					>
						{isAccepting ? "Joining..." : "Accept Invitation"}
					</Button>
				</CardContent>
			</Card>
		</div>
	);
}
