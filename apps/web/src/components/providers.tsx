"use client";

import { Toaster } from "@godamse/ui/components/sonner";
import { TooltipProvider } from "@godamse/ui/components/tooltip";
import { QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { getQueryClient } from "@/lib/query-client";
import { ThemeProvider } from "./theme-provider";

type ProvidersProps = {
	children: ReactNode;
};

export default function Providers({ children }: ProvidersProps) {
	const queryClient = getQueryClient();

	return (
		<QueryClientProvider client={queryClient}>
			<ThemeProvider
				attribute="class"
				defaultTheme="system"
				disableTransitionOnChange
				enableSystem
			>
				<TooltipProvider>{children}</TooltipProvider>
				<Toaster richColors />
			</ThemeProvider>
		</QueryClientProvider>
	);
}
