import type { Metadata, Viewport } from "next";
import { CANONICAL_ORIGIN, withBase } from "../lib/paths";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(`${CANONICAL_ORIGIN}/`),
  title: "Subscription Reminder by The Subscription Guy",
  description: "I watch the renewals. You keep the cash.",
  manifest: withBase("/manifest.webmanifest"),
  appleWebApp: { capable: true, title: "Sub Reminder", statusBarStyle: "default" },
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
        <meta property="og:title" content="Subscription Reminder by The Subscription Guy" />
        <meta property="og:description" content="I watch the renewals. You keep the cash." />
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
