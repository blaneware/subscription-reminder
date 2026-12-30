import type { Metadata, Viewport } from "next";
import { APP_SHORT_NAME, APP_TITLE, TAGLINE, TAGLINE_SUB } from "../lib/brand";
import { CANONICAL_ORIGIN, withBase } from "../lib/paths";
import "./globals.css";

export const metadata: Metadata = {
  metadataBase: new URL(`${CANONICAL_ORIGIN}/`),
  title: APP_TITLE,
  description: `${TAGLINE} ${TAGLINE_SUB}`,
  manifest: withBase("/manifest.webmanifest"),
  appleWebApp: { capable: true, title: APP_SHORT_NAME, statusBarStyle: "default" },
  icons: { icon: withBase("/icon.svg"), apple: withBase("/apple-touch-icon.png") },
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
        <script
          dangerouslySetInnerHTML={{
            __html:
              'try{localStorage.removeItem("trial-alarm-theme")}catch(e){}document.documentElement.removeAttribute("data-theme");',
          }}
        />
        <meta name="theme-color" media="(prefers-color-scheme: light)" content="#F7F3E8" />
        <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#14130f" />
        <meta name="referrer" content="no-referrer-when-downgrade" />
        <meta property="og:title" content={APP_TITLE} />
        <meta property="og:description" content={`${TAGLINE} ${TAGLINE_SUB}`} />
        <meta property="og:url" content={`${CANONICAL_ORIGIN}/`} />
        <meta property="og:image" content={`${CANONICAL_ORIGIN}/og.jpg`} />
        <meta property="og:image:type" content="image/jpeg" />
        <meta property="og:image:width" content="1200" />
        <meta property="og:image:height" content="630" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:title" content={APP_TITLE} />
        <meta name="twitter:description" content={`${TAGLINE} ${TAGLINE_SUB}`} />
      </head>
      <body>
        <script src={withBase("/config.js")} defer />
        {children}
      </body>
    </html>
  );
}
