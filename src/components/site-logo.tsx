import { siteName } from "@/lib/site";

export function SiteLogo({ className = "h-7 w-auto" }: { className?: string }) {
  return (
    // eslint-disable-next-line @next/next/no-img-element -- brand SVG wordmark; next/image needs SVG opt-in
    <img
      src="/brand/papernikalo-logo.svg"
      alt={siteName}
      width={305}
      height={64}
      className={className}
      decoding="async"
    />
  );
}
