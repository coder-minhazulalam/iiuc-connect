import type { Metadata, Viewport } from "next";
import { Suspense } from "react";

import { Plus_Jakarta_Sans } from "next/font/google";

import { PointerGlow } from "@/components/motion/primitives";
import { SmoothScroll } from "@/components/motion/smooth-scroll";
import { NavigationLoader } from "@/components/ui/navigation-loader";

import "./globals.css";

/** Self-hosted by Next at build time; the variable font keeps this to one small file. */
const jakarta = Plus_Jakarta_Sans({
  subsets: ["latin"],
  display: "swap",
  variable: "--font-jakarta",
});

export const metadata: Metadata = {
  metadataBase: new URL(
    process.env.NEXT_PUBLIC_SITE_URL || "https://iiuc-connect-rust.vercel.app",
  ),
  title: {
    default: "IIUC Connect",
    template: "%s · IIUC Connect",
  },
  description:
    "A verified alumni and professional network for International Islamic University Chittagong.",
  openGraph: {
    type: "website",
    siteName: "IIUC Connect",
    title: "IIUC Connect",
    description:
      "A verified alumni and professional network for International Islamic University Chittagong.",
    images: [
      {
        url: "/icons/icon-512.png",
        width: 512,
        height: 512,
        alt: "IIUC Connect Official Logo",
      },
    ],
  },
  twitter: {
    card: "summary",
    title: "IIUC Connect",
    description:
      "A verified alumni and professional network for International Islamic University Chittagong.",
    images: ["/icons/icon-512.png"],
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  colorScheme: "dark",
  themeColor: "#071812",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${jakarta.variable} h-full antialiased`}>
      <body className="flex min-h-full flex-col bg-background text-foreground">
        {children}
        <Suspense fallback={null}>
          <NavigationLoader />
        </Suspense>
        <PointerGlow />
        <SmoothScroll />
      </body>
    </html>
  );
}
