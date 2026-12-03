/** Pages that require a signed-in session cookie. */
export const protectedPagePaths = [
  "/account",
  "/progress",
  "/services",
  "/transactions",
  "/admin",
] as const;

export type ProtectedPagePath = (typeof protectedPagePaths)[number];

export function isProtectedPath(pathname: string) {
  return protectedPagePaths.some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}

/** Only allow same-origin relative paths back after sign-in. */
export function safeNextPath(value: string | null | undefined) {
  if (!value) return "/";
  if (!value.startsWith("/") || value.startsWith("//")) return "/";
  if (value.startsWith("/sign-in") || value.startsWith("/signup")) return "/";
  return value;
}
