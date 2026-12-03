import { getSiteUrl } from "@/lib/site";

function originAllowed(candidate: string, requestOrigin: string) {
  const site = getSiteUrl();
  return candidate === site || candidate === requestOrigin;
}

/**
 * Same-site browser calls are allowed.
 * Same-origin GET/fetch often omits the Origin header, so also accept
 * Sec-Fetch-Site: same-origin and matching Referer.
 */
export function isSameSite(request: Request) {
  const requestOrigin = new URL(request.url).origin;
  const origin = request.headers.get("origin");
  if (origin) return originAllowed(origin, requestOrigin);

  const fetchSite = request.headers.get("sec-fetch-site");
  if (fetchSite === "same-origin" || fetchSite === "none") return true;

  const referer = request.headers.get("referer");
  if (referer) {
    try {
      return originAllowed(new URL(referer).origin, requestOrigin);
    } catch {
      return false;
    }
  }

  return false;
}
