import type { Metadata } from "next";
import { Inter, Montserrat, Geist_Mono, Barlow_Condensed } from "next/font/google";
import "./globals.css";

const inter = Inter({
  variable: "--font-inter",
  subsets: ["latin"],
});

const montserrat = Montserrat({
  variable: "--font-montserrat",
  subsets: ["latin"],
  display: "swap",
});

const display = Barlow_Condensed({variable:"--font-display",subsets:["latin"],weight:["600","700"],display:"swap"});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  metadataBase: new URL('https://www.evolevex.com'),
  title: {
    default: "EvoLeveX — Evolve. Elevate. Excel.",
    template: "%s | EvoLeveX",
  },
  description:
    "A digital-first men's performance and life strategy platform for sharper thinking, stronger habits and deliberate personal evolution.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`${inter.variable} ${montserrat.variable} ${geistMono.variable} ${display.variable} h-full antialiased`}
    >
      <body className="min-h-full flex flex-col">{children}</body>
    </html>
  );
}
