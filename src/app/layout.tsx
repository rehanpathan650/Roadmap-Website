import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { SmoothScroll } from "@/components/smooth-scroll";
import { Nav } from "@/components/nav";
import { Footer } from "@/components/footer";
import { HideOnLogin } from "@/components/hide-on-login";

const geist = Geist({ variable: "--font-geist", subsets: ["latin"] });
const mono = Geist_Mono({ variable: "--font-mono-face", subsets: ["latin"] });

// Every page reads live progress from the DB and uses a per-request CSP nonce, so never prerender at build time.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: "My Roadmaps: AI Engineering & Competitive Programming", template: "%s · My Roadmaps" },
  description: "Personal progress tracker for AI Engineering (with research) and Competitive Programming.",
  robots: { index: false, follow: false },
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${geist.variable} ${mono.variable} antialiased`}>
      <body className="min-h-screen flex flex-col">
        <SmoothScroll />
        <Nav />
        <main className="flex-1">{children}</main>
        <HideOnLogin><Footer /></HideOnLogin>
      </body>
    </html>
  );
}
