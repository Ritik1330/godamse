"use client";

import OrgSwitcher from "@/components/org-switcher";
import type { authClient } from "@/lib/auth-client";

type DashboardProps = {
	session: typeof authClient.$Infer.Session;
};

export default function Dashboard({ session }: DashboardProps) {
	return (
		<OrgSwitcher
			activeOrganizationId={session.session.activeOrganizationId ?? null}
			userEmail={session.user.email}
			userName={session.user.name}
		/>
	);
}
