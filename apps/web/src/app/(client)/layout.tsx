import type { ReactNode } from "react";
import Header from "@/components/header";

type ClientLayoutProps = {
	children: ReactNode;
};

export default function ClientLayout({ children }: ClientLayoutProps) {
	return (
		<div className="grid h-svh grid-rows-[auto_1fr]">
			<Header />
			{children}
		</div>
	);
}
