import {
	Breadcrumb,
	BreadcrumbItem,
	BreadcrumbList,
	BreadcrumbPage,
} from "@godamse/ui/components/breadcrumb";
import { Separator } from "@godamse/ui/components/separator";
import {
	SidebarInset,
	SidebarProvider,
	SidebarTrigger,
} from "@godamse/ui/components/sidebar";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import type { ReactNode } from "react";
import { AccessGuard } from "@/components/auth/access-guard";
import { AppSidebar } from "@/components/owner/sidebar/app-sidebar";
import { authClient } from "@/lib/auth-client";

type OwnerLayoutProps = {
	children: ReactNode;
};

export default async function OwnerLayout({ children }: OwnerLayoutProps) {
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
		<SidebarProvider>
			<AppSidebar />
			<SidebarInset>
				<header className="flex h-14 shrink-0 items-center gap-2 border-b px-4">
					<SidebarTrigger className="-ml-1" />
					<Separator
						className="mr-2 data-vertical:h-4 data-vertical:self-auto"
						orientation="vertical"
					/>
					<Breadcrumb>
						<BreadcrumbList>
							<BreadcrumbItem>
								<BreadcrumbPage>Owner Workspace</BreadcrumbPage>
							</BreadcrumbItem>
						</BreadcrumbList>
					</Breadcrumb>
				</header>
				<div className="flex flex-1 flex-col gap-4 p-4">
					<AccessGuard allow="owner">{children}</AccessGuard>
				</div>
			</SidebarInset>
		</SidebarProvider>
	);
}
