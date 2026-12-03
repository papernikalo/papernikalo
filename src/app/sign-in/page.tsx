import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { SignInForm } from "@/components/auth-forms";
import { LegalPage } from "@/components/legal-page";
import { readCurrentUser } from "@/lib/auth";
import { safeNextPath } from "@/lib/protected-routes";
import { privatePageMetadata } from "@/lib/seo";

export const metadata: Metadata = privatePageMetadata({
  path: "/sign-in",
  title: "Sign in",
  description: "Sign in with the user id and password you chose.",
});

export const instant = false;

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ next?: string }>;
}) {
  const params = await searchParams;
  const next = safeNextPath(params.next);
  if (await readCurrentUser()) redirect(next);

  return (
    <LegalPage
      centered
      title="Sign in"
      description="Use the user id and password you set when you signed up."
    >
      <Suspense fallback={<p className="text-sm text-[#4B5563]">Loading…</p>}>
        <SignInForm />
      </Suspense>
    </LegalPage>
  );
}
