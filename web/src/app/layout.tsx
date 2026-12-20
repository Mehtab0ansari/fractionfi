import type { Metadata } from "next";
import Script from "next/script";
import { Providers } from "@/components/providers";
import "./globals.css";

export const metadata: Metadata = {
  title: "fractionfi — Own Tokenized RWA",
  description:
    "Back your favorite villas, hotels, restaurants, and experiences. Unlock stays, dining, and rewards.",
  openGraph: {
    title: "fractionfi — Own Tokenized RWA",
    description:
      "Back your favorite villas, hotels, restaurants, and experiences. Unlock stays, dining, and rewards.",
    type: "website",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link
          rel="preconnect"
          href="https://fonts.gstatic.com"
          crossOrigin="anonymous"
        />
        <link
          href="https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;600&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="bg-[#0A0A0C] text-[#F4F4F0] antialiased">
        <Script src="/assets/fraction-data.js" strategy="beforeInteractive" />
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
