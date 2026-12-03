"use client";

import { usePathname } from "next/navigation";

/** Hide the floating chatbot where chat is already embedded. */
export function ExceptHome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/" || pathname === "/ask-ai") return null;
  return children;
}
