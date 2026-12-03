import { NextResponse, type NextRequest } from "next/server";
import { ACCESS_COOKIE, REFRESH_COOKIE } from "@/lib/auth-config";
import { isProtectedPath, safeNextPath } from "@/lib/protected-routes";

function hasSession(request: NextRequest) {
  return Boolean(
    request.cookies.get(ACCESS_COOKIE)?.value || request.cookies.get(REFRESH_COOKIE)?.value,
  );
}

export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  if (!isProtectedPath(pathname)) {
    return NextResponse.next();
  }

  if (hasSession(request)) {
    return NextResponse.next();
  }

  const signIn = request.nextUrl.clone();
  signIn.pathname = "/sign-in";
  signIn.search = "";
  const next = safeNextPath(`${pathname}${search}`);
  if (next !== "/") {
    signIn.searchParams.set("next", next);
  }
  return NextResponse.redirect(signIn);
}

export const config = {
  matcher: [
    "/account",
    "/account/:path*",
    "/progress",
    "/progress/:path*",
    "/services",
    "/services/:path*",
    "/transactions",
    "/transactions/:path*",
    "/admin",
    "/admin/:path*",
  ],
};
