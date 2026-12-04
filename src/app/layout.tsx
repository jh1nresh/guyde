import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";

const geistSans = Geist({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-geist-sans", display: "swap" });
const geistMono = Geist_Mono({ subsets: ["latin"], weight: ["400", "500"], variable: "--font-geist-mono", display: "swap" });

export const metadata: Metadata = {
  title: "Guyde — Interactive Product Demo Studio",
  description:
    "Self-hosted Supademo and Arcade alternative. Capture clickable walkthroughs with the Chrome extension, craft hotspot zoom steps in Studio, embed anywhere, and keep your funnel analytics.",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0B0D14",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en" className={`dark ${geistSans.variable} ${geistMono.variable}`}>
      <body className="min-h-dvh bg-[#0B0D14] font-sans text-[#EEF0F5] antialiased selection:bg-[#38BDF8]/25 selection:text-[#EEF0F5]">
        {children}
      </body>
    </html>
  );
}
