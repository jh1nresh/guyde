import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Guyde — Open-Source Interactive Product Demos",
  description:
    "Self-hosted Supademo & Arcade alternative. Capture clickable walkthroughs with the Chrome extension, craft hotspot zoom steps in Studio, embed anywhere, and own your funnel analytics.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark">
      <body className="min-h-screen bg-[#0A0A0C] text-[#F5F5F7] selection:bg-[#FF5A36]/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}
