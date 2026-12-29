import type { Metadata } from "next";
import Link from "next/link";
import { JsonLd } from "@/components/json-ld";
import { LegalPage } from "@/components/legal-page";
import { PolicyAccordion, PolicyNav } from "@/components/policy-pages";
import { merchant } from "@/lib/merchant";
import { pageJsonLd, pageMetadata, publicPage } from "@/lib/seo";
import { siteName } from "@/lib/site";

const page = publicPage("/terms");

export const metadata: Metadata = pageMetadata(page);

export default function TermsPage() {
  const courts = merchant.city.trim()
    ? `the courts at ${merchant.city.trim()}`
    : "the courts in India";

  return (
    <LegalPage
      title={page.title}
      description={`These terms apply to ${siteName}. Last updated 21 November 2026.`}
    >
      <JsonLd data={pageJsonLd(page)} />
      <PolicyNav />
      <p>
        {merchant.legalName} offers {siteName}. Using the site
        {/* or paying for the form tools */} means you accept these terms.
      </p>
      <PolicyAccordion
        items={[
          {
            id: "service",
            title: "The service",
            children: (
              <p>
                The site offers typing tests, steno dictation, an AI assistant and form document tools.
                Exam rules shown here come from the notices we link, and the official notice always
                decides. The form document tools run in your browser. {siteName} does not upload those
                files and does not submit an application for you.
              </p>
            ),
          },
          // {
          //   id: "payment",
          //   title: "Price and payment",
          //   children: (
          //     <p>
          //       The price is shown in Indian rupees and is the amount charged. You enter card, UPI, or
          //       netbanking details only in the payment window. A payment is complete when that window
          //       confirms the amount and this server checks it. Closing the window before that is not a
          //       purchase.
          //     </p>
          //   ),
          // },
          {
            id: "use",
            title: "Acceptable use",
            children: (
              <p>
                Do not use the site to break the law, to interfere with it, or to present a practice
                result as an official one.
              </p>
            ),
          },
          {
            id: "disputes",
            title: "Contact and disputes",
            children: (
              <p>
                Questions go to the{" "}
                <Link href="/contact" className="underline underline-offset-4">
                  contact
                </Link>{" "}
                page. Indian law applies. Disputes are subject to {courts}.
              </p>
            ),
          },
        ]}
      />
    </LegalPage>
  );
}
