import type { Route } from "next";
import { redirect } from "next/navigation";

export default function DashboardRedirectPage() {
	redirect("/owner/dashboard" as Route);
}
