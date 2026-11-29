import type { ReactNode } from "react";
import type { Metadata, Viewport } from "next";
import Providers from "./providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "Maple Sanctum",
  description: "Dream journal with Maple",
  appleWebApp: {
    capable: true,
    title: "Maple",
    statusBarStyle: "black",
  },
  icons: {
    apple: "/icon-192.png",
  },
};

export const viewport: Viewport = {
  themeColor: "#0a0514",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}