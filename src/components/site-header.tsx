"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useId, useRef, useState } from "react";
import { useAuth } from "@/components/auth-provider";
import { SiteLogo } from "@/components/site-logo";
import type { PublicUser } from "@/lib/auth-config";

const headerLinks = [
  { href: "/typing", label: "Typing", shortLabel: "Typing", currentClass: "font-semibold text-[#F97316]" },
  { href: "/steno", label: "Steno", shortLabel: "Steno", currentClass: "font-semibold text-[#F97316]" },
  { href: "/tools", label: "Tools", shortLabel: "Tools", currentClass: "font-semibold text-[#F97316]" },
  { href: "/progress", label: "Progress", shortLabel: "Progress", currentClass: "font-semibold text-[#F97316]" },
  { href: "/ask-ai", label: "Ask AI", shortLabel: "Ask AI", currentClass: "font-semibold text-[#F97316]" },

] as const;

export function AccountMenu({ initialUser }: { initialUser: PublicUser | null }) {
  const pathname = usePathname();
  const { user, ready, signOut } = useAuth();
  const current = ready ? user : (user ?? initialUser);
  const signingIn = pathname === "/sign-in";
  const [open, setOpen] = useState(false);
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    function closeOnOutside(event: PointerEvent) {
      if (!menuRef.current?.contains(event.target as Node)) setOpen(false);
    }
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("pointerdown", closeOnOutside);
    document.addEventListener("keydown", closeOnEscape);
    return () => {
      document.removeEventListener("pointerdown", closeOnOutside);
      document.removeEventListener("keydown", closeOnEscape);
    };
  }, [open]);

  if (current) {
    const letter = (current.name.trim() || current.userId).charAt(0).toUpperCase();
    return (
      <div className="relative" ref={menuRef}>
        <button
          type="button"
          aria-haspopup="menu"
          aria-expanded={open}
          aria-label={`Account menu for ${current.name.trim() || current.userId}`}
          onClick={() => setOpen((current) => !current)}
          className="grid h-9 w-9 place-items-center overflow-hidden rounded-full border border-[#F97316] bg-white text-sm font-semibold text-[#16245C] hover:bg-[#FFEDD5]"
        >
          {current.photo ? (
            <img src={current.photo} alt="" className="h-full w-full object-cover" />
          ) : (
            letter
          )}
        </button>
        {open ? (
          <div
            role="menu"
            className="absolute right-0 z-30 mt-2 w-52 rounded-xl border border-[#E3E6EB] bg-white p-1 shadow-sm"
          >
            <Link
              href="/account"
              role="menuitem"
              className="block rounded-lg px-3 py-2 text-sm text-[#111827] hover:bg-[#F3F4F6]"
              onClick={() => setOpen(false)}
            >
              View account details
            </Link>
            {/* <Link
              href="/services"
              role="menuitem"
              className="block rounded-lg px-3 py-2 text-sm text-[#111827] hover:bg-[#F3F4F6]"
              onClick={() => setOpen(false)}
            >
              Services
            </Link>
            <Link
              href="/transactions"
              role="menuitem"
              className="block rounded-lg px-3 py-2 text-sm text-[#111827] hover:bg-[#F3F4F6]"
              onClick={() => setOpen(false)}
            >
              Transactions
            </Link> */}
            {current.admin ? (
              <Link
                href="/admin"
                role="menuitem"
                className="block rounded-lg px-3 py-2 text-sm text-[#111827] hover:bg-[#F3F4F6]"
                onClick={() => setOpen(false)}
              >
                Admin
              </Link>
            ) : null}
            <button
              type="button"
              role="menuitem"
              className="block w-full rounded-lg px-3 py-2 text-left text-sm text-[#111827] hover:bg-[#F3F4F6]"
              onClick={() => {
                setOpen(false);
                void signOut();
              }}
            >
              Sign out
            </button>
          </div>
        ) : null}
      </div>
    );
  }

  return (
    <Link
      href="/sign-in"
      aria-current={signingIn ? "page" : undefined}
      className="rounded-lg bg-[#F97316] px-3.5 py-2 text-[14px] font-semibold text-[#16245C] hover:bg-[#EA580C] sm:px-[18px] sm:py-2.5 sm:text-[15px]"
    >
      Sign in
    </Link>
  );
}

function linkIsCurrent(pathname: string, href: string) {
  if (href === "/tools") {
    return pathname === "/tools" || (pathname.startsWith("/tools/") && !pathname.startsWith("/tools/typing"));
  }
  if (href === "/typing") return pathname === href;
  return pathname === href || pathname.startsWith(`${href}/`);
}

export function SiteHeader({
  mobileAccount,
  desktopAccount,
}: {
  mobileAccount: React.ReactNode;
  desktopAccount: React.ReactNode;
}) {
  const pathname = usePathname();
  const [menuOpen, setMenuOpen] = useState(false);
  const menuId = useId();

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!menuOpen) return;
    function onKey(event: KeyboardEvent) {
      if (event.key === "Escape") setMenuOpen(false);
    }
    document.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [menuOpen]);

  return (
    <header className="sticky top-0 z-20 border-b border-[#E3E7F3]/80 bg-[#F6F7FB]/95 backdrop-blur">
      <nav
        aria-label="Primary"
        className="mx-auto flex w-full max-w-[1200px] items-center justify-between gap-3 px-4 py-3 sm:px-6 sm:py-4"
      >
        <Link href="/" aria-label="PaperNikalo home" className="inline-flex min-w-0 items-center">
          <SiteLogo className="h-7 w-auto sm:h-8" />
        </Link>

        <div className="hidden items-center gap-6 text-[15px] font-medium md:flex">
          {headerLinks.map((link) => {
            const current = linkIsCurrent(pathname, link.href);
            return (
              <Link
                key={link.href}
                href={link.href}
                aria-current={current ? "page" : undefined}
                className={current ? link.currentClass : "text-[#16245C] hover:text-[#1D4ED8]"}
              >
                {link.label}
              </Link>
            );
          })}
          {desktopAccount}
        </div>

        <div className="flex items-center gap-2 md:hidden">
          {mobileAccount}
          <button
            type="button"
            aria-expanded={menuOpen}
            aria-controls={menuId}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            onClick={() => setMenuOpen((open) => !open)}
            className="grid h-10 w-10 place-items-center rounded-xl border border-[#C7CEE6] bg-white text-[#16245C]"
          >
            {menuOpen ? (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M6 6l12 12M18 6L6 18" />
              </svg>
            ) : (
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                <path d="M4 7h16M4 12h16M4 17h16" strokeLinecap="round" />
              </svg>
            )}
          </button>
        </div>
      </nav>

      {menuOpen ? (
        <div id={menuId} className="border-t border-[#E3E7F3] bg-white md:hidden">
          <div className="mx-auto flex w-full max-w-[1200px] flex-col gap-1 px-4 py-3">
            {headerLinks.map((link) => {
              const current = linkIsCurrent(pathname, link.href);
              return (
                <Link
                  key={link.href}
                  href={link.href}
                  aria-current={current ? "page" : undefined}
                  onClick={() => setMenuOpen(false)}
                  className={
                    current
                      ? "rounded-xl bg-[#FFEDD5] px-4 py-3 text-[15px] font-semibold text-[#9A3412]"
                      : "rounded-xl px-4 py-3 text-[15px] font-medium text-[#16245C] hover:bg-[#F6F7FB]"
                  }
                >
                  {link.label}
                </Link>
              );
            })}
          </div>
        </div>
      ) : null}
    </header>
  );
}
