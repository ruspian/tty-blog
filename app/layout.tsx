import type { Metadata, Viewport } from "next";
import { JetBrains_Mono } from "next/font/google";
import { SITE } from "@/lib/profile";
import "./globals.css";
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jb" });
const description = "Blog developer yang dijalankan lewat terminal.";
export const metadata: Metadata = {
  metadataBase: new URL(SITE.url),
  title: "guest@terminal: ~",
  description,
  openGraph: { title: "guest@terminal: ~", description, type: "website", locale: "id_ID", url: "/" },
  alternates: { canonical: "/", types: { "application/rss+xml": "/rss.xml" } },
};
export const viewport: Viewport = { width: "device-width", initialScale: 1, interactiveWidget: "resizes-content" };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="id" className={mono.variable}><body>{children}</body></html>;
}
