"use client";

import { usePathname } from "next/navigation";

export function ExceptHome({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  if (pathname === "/") return null;
  return children;
}
