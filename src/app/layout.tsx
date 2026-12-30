import type { Metadata, Viewport } from "next";
import { CANONICAL_ORIGIN, withBase } from "../lib/paths";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(`${CANONICAL_ORIGIN}/`),
  title: "Trial Alarm",
  description: "Catch free trials, intro prices, 0% APR promos, and first-year card fees before the higher charge hits. No account needed.",
  manifest: withBase("/manifest.webmanifest"),
  appleWebApp: { capable: true, title: "Trial Alarm", statusBarStyle: "default" },
  icons: { icon: withBase("/icon.svg"), apple: withBase("/icon-192.png") },
};

export const viewport: Viewport = {
  themeColor: "#F7F3E8",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <head>
        <meta property="og:title" content="Trial Alarm" />
        <meta property="og:url" content={`${CANONICAL_ORIGIN}/`} />
        <meta property="og:image" content={`${CANONICAL_ORIGIN}/og.jpg`} />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:card" content="summary_large_image" />
      </head>
      <body>
        <script src={withBase("/config.js")} defer />
        {children}
      </body>
    </html>
  );
}
