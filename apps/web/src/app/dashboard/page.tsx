import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { authClient } from "@/lib/auth-client";
import Dashboard from "./dashboard";

export default async function DashboardPage() {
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

	return <Dashboard session={session} />;
}
