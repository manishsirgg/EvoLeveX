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

const socialImage = "https://www.evolevex.com/brand/evolevex-social-logo.png";

export const metadata: Metadata = {
  metadataBase: new URL('https://www.evolevex.com'),
  title: {
    default: "EvoLeveX — Evolve. Elevate. Excel.",
    template: "%s | EvoLeveX",
  },
  description:
    "A digital-first men's performance and life strategy platform for sharper thinking, stronger habits and deliberate personal evolution.",
  openGraph: {
    title: "EvoLeveX — Evolve. Elevate. Excel.",
    description: "Men’s performance and life strategy: intelligence, tools and community for deliberate growth.",
    siteName: "EvoLeveX",
    type: "website",
    images: [{ url: socialImage, width: 1200, height: 1200, type: "image/png", alt: "EvoLeveX logo" }],
  },
  twitter: {
    card: "summary",
    title: "EvoLeveX — Evolve. Elevate. Excel.",
    description: "Men’s performance and life strategy.",
    images: [socialImage],
  },
  icons: {
    icon: [{ url: "/brand/evolevex-social-logo.png", type: "image/png", sizes: "1200x1200" }],
    shortcut: "/brand/evolevex-social-logo.png",
    apple: "/brand/evolevex-social-logo.png",
  },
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
