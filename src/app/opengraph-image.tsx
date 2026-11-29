import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import { siteName, siteTagline } from "@/lib/site";

export const alt = `${siteName}. ${siteTagline}.`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

export default async function OpenGraphImage() {
  const logo = await readFile(join(process.cwd(), "public/brand/papernikalo-logo-1200.png"));
  const logoSrc = `data:image/png;base64,${logo.toString("base64")}`;

  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          backgroundColor: "#F6F7F9",
          padding: "80px",
        }}
      >
        <img src={logoSrc} width={560} height={118} alt="" />
        <div style={{ display: "flex", marginTop: 36, fontSize: 36, color: "#4B5563" }}>
          {siteTagline}
        </div>
      </div>
    ),
    { ...size },
  );
}
