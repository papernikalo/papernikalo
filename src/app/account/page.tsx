import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { AccountPanel } from "@/components/account-panel";
import { PageFrame } from "@/components/page-frame";
import { privatePageMetadata } from "@/lib/seo";
import { hasSessionCookie } from "@/lib/session-cookie";

export const metadata: Metadata = privatePageMetadata({
  path: "/account",
  title: "Account",
  description: "Your name, profile picture, user id, email, and mobile number.",
});

export const instant = false;

export default async function AccountPage() {
  if (!(await hasSessionCookie())) redirect("/sign-in?next=/account");

  return (
    <PageFrame title="Account" summary="Your name, picture, and the contact details saved with this sign-in.">
      <AccountPanel />
    </PageFrame>
  );
}
