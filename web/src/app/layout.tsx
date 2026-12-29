import type { Metadata, Viewport } from "next";
import { Barlow_Condensed, Inter, JetBrains_Mono } from "next/font/google";
import Script from "next/script";
import { Providers } from "@/components/providers";
import "./globals.css";

const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["600", "700", "800"],
  variable: "--font-barlow-condensed",
  display: "swap",
});

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--font-inter",
  display: "swap",
});

const jetbrainsMono = JetBrains_Mono({
  subsets: ["latin"],
  weight: ["400", "600"],
  variable: "--font-jetbrains-mono",
  display: "swap",
});

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0A0A0C",
};

const SITE_URL =
  process.env.NEXT_PUBLIC_SITE_URL || "https://fractionfi.vercel.app";

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: {
    default: "fractionfi — Back Your Favorite Place",
    template: "%s | fractionfi",
  },
  description:
    "Back your favorite villas, hotels, restaurants, and experiences. Unlock stays, dining, and rewards.",
  keywords: [
    "fractionfi",
    "hospitality loyalty passes",
    "tokenized RWA",
    "villa rewards",
    "hotel perks",
    "dining rewards",
  ],
  alternates: {
    canonical: "/",
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
    },
  },
  openGraph: {
    title: "fractionfi — Back Your Favorite Place",
    description:
      "Back your favorite villas, hotels, restaurants, and experiences. Unlock stays, dining, and rewards.",
    url: SITE_URL,
    siteName: "fractionfi",
    type: "website",
  },
  twitter: {
    card: "summary_large_image",
    title: "fractionfi — Back Your Favorite Place",
    description:
      "Back your favorite villas, hotels, restaurants, and experiences. Unlock stays, dining, and rewards.",
  },
};

const jsonLd = {
  "@context": "https://schema.org",
  "@graph": [
    {
      "@type": "Organization",
      name: "fractionfi",
      url: SITE_URL,
      description:
        "Back your favorite villas, hotels, restaurants, and experiences. Unlock stays, dining, and rewards.",
    },
    {
      "@type": "WebSite",
      name: "fractionfi",
      url: SITE_URL,
    },
  ],
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      className={`dark ${barlowCondensed.variable} ${inter.variable} ${jetbrainsMono.variable}`}
      style={{ colorScheme: "dark" }}
      suppressHydrationWarning
    >
      <body className="bg-[#0A0A0C] text-[#F4F4F0] antialiased">
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
        />
        <Script src="/assets/fraction-data.js" strategy="afterInteractive" />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
