export const tabs = [
  {
    href: "/tools",
    label: "Tools",
    summary: "Get a form photo, signature, and PDF ready before you upload them.",
  },
  {
    href: "/steno",
    label: "Steno",
    summary: "Listen to a dictation, take it down in shorthand, then type your transcription.",
  },
] as const;

export const publicPaths = ["/", ...tabs.map((tab) => tab.href)] as const;

export type TabHref = (typeof tabs)[number]["href"];

export function tabByHref(href: TabHref) {
  const tab = tabs.find((item) => item.href === href);
  if (!tab) {
    throw new Error(`Missing tab ${href}`);
  }
  return tab;
}
