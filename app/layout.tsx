import type { Metadata, Viewport } from "next";
import { JetBrains_Mono } from "next/font/google";
import "./globals.css";
const mono = JetBrains_Mono({ subsets: ["latin"], variable: "--font-jb" });
export const metadata: Metadata = { title: "guest@terminal: ~", description: "Blog developer yang dijalankan lewat terminal." };
export const viewport: Viewport = { width: "device-width", initialScale: 1 };
export default function RootLayout({ children }: { children: React.ReactNode }) {
  return <html lang="id" className={mono.variable}><body>{children}</body></html>;
}
