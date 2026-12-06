import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { Nav } from "@/components/Nav";

const geistSans = Geist({ variable: "--font-geist-sans", subsets: ["latin", "latin-ext"] });
const geistMono = Geist_Mono({ variable: "--font-geist-mono", subsets: ["latin"] });

export const metadata: Metadata = {
  title: "TruckRoute AI",
  description: "Turn coordinator route instructions into navigation that follows every checkpoint.",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, themeColor: "#0a1120" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}>
      <body className="min-h-full bg-navy font-sans text-white">
        <Nav />
        <main className="mx-auto w-full max-w-5xl px-4 pb-28 pt-4 md:pb-10">{children}</main>
      </body>
    </html>
  );
}
