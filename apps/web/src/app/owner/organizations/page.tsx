import { headers } from "next/headers";
import { redirect } from "next/navigation";
import OrgSwitcher from "@/components/org-switcher";
import { authClient } from "@/lib/auth-client";

export default async function OrganizationsPage() {
	const incomingHeaders = await headers();
	const cookie = incomingHeaders.get("cookie");
	let session: typeof authClient.$Infer.Session | null = null;

	try {
		const result = await authClient.getSession({
			fetchOptions: {
				headers: cookie ? { cookie } : {},
			},
		});
		session = result.data ?? null;
	} catch {
		session = null;
	}

	if (!session?.user) {
		redirect("/login");
	}

	return (
		<OrgSwitcher
			activeOrganizationId={session.session.activeOrganizationId ?? null}
			userEmail={session.user.email}
			userName={session.user.name}
		/>
	);
}
