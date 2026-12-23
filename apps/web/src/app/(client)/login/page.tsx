"use client";

import type { Route } from "next";
import { useRouter, useSearchParams } from "next/navigation";
import { Suspense, useEffect, useState } from "react";
import Loader from "@/components/loader";
import SignInForm from "@/components/sign-in-form";
import SignUpForm from "@/components/sign-up-form";
import { authClient } from "@/lib/auth-client";

const getSafeRedirect = (value: string | null): string => {
	if (!value?.startsWith("/") || value.startsWith("//")) {
		return "/owner/dashboard";
	}

	return value;
};

function LoginContent() {
	const router = useRouter();
	const searchParams = useSearchParams();
	const redirectTo = getSafeRedirect(searchParams.get("next"));
	const { data: session, isPending } = authClient.useSession();
	const [showSignIn, setShowSignIn] = useState(true);

	useEffect(() => {
		if (!isPending && session?.user) {
			router.replace(redirectTo as Route);
		}
	}, [isPending, redirectTo, router, session]);

	if (isPending || session?.user) {
		return <Loader />;
	}

	if (showSignIn) {
		return (
			<SignInForm
				onSwitchToSignUp={() => setShowSignIn(false)}
				redirectTo={redirectTo}
			/>
		);
	}

	return (
		<SignUpForm
			onSwitchToSignIn={() => setShowSignIn(true)}
			redirectTo={redirectTo}
		/>
	);
}

export default function LoginPage() {
	return (
		<Suspense fallback={<Loader />}>
			<LoginContent />
		</Suspense>
	);
}
