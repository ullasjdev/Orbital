import "@fontsource-variable/space-grotesk";
import "@fontsource/ibm-plex-mono/400.css";
import "lenis/dist/lenis.css";
import "./globals.css";
import type { Metadata, Viewport } from "next";
import { Analytics } from "@vercel/analytics/next";

export const metadata: Metadata = {
  title: "ORBITAL — Real-time Earth satellite explorer",
  description: "3D satellite positions predicted with SGP4 from CelesTrak orbital data.",
};
export const viewport: Viewport = { themeColor: "#02040a" };

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>
        {children}
        <Analytics />
      </body>
    </html>
  );
}
