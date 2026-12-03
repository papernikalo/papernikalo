import Link from "next/link";
import { SiteLogo } from "@/components/site-logo";
import { policyLinks } from "@/lib/policies";
import { siteName } from "@/lib/site";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-[#E3E6EB] bg-white">
      <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-5 px-4 py-7 sm:flex-row sm:items-start sm:justify-between sm:gap-6 sm:px-6 sm:py-8">
        <div>
          <SiteLogo className="h-6 w-auto" />
          <p className="mt-2 max-w-sm text-sm leading-6 text-[#4B5563]">
            © 2026 {siteName}. All rights reserved.
          </p>
        </div>
        <nav aria-label="Policies" className="flex max-w-xl flex-col gap-2 text-sm sm:flex-row sm:flex-wrap sm:gap-x-5 sm:gap-y-2">
          {policyLinks.map((link) => (
            <Link
              key={link.href}
              href={link.href}
              className="text-[#4B5563] hover:text-[#111827]"
            >
              {link.label}
            </Link>
          ))}
        </nav>
      </div>

    </footer>
  );
}
