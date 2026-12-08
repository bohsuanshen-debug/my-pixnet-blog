import type { Metadata } from "next";
import { GoogleAnalytics } from "@next/third-parties/google";
import { SpeedInsights } from "@vercel/speed-insights/next";
import "./globals.css";
import Header from "@/components/Header";
import Footer from "@/components/Footer";
import { getSiteUrl } from "@/lib/utils";

const siteUrl = getSiteUrl();

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl),
  applicationName: "影視戴爾瑞",
  title: {
    default: "影視戴爾瑞 | 電影影集心得分享",
    template: "%s | 影視戴爾瑞",
  },
  description:
    "紀錄影視感動瞬間。分享電影、影集心得，喜歡的朋友快到 FB 給【影視戴爾瑞】一個讚！",
  authors: [{ name: "戴爾瑞" }],
  verification: {
    google:
      process.env.NEXT_PUBLIC_GSC_VERIFICATION ||
      "12fb8cUsqPU1kryC7D5aWM28QHxpY6yti1lAOWG4kkI",
  },
  icons: {
    icon: [
      { url: "/favicon.ico", sizes: "any" },
      { url: "/favicon-32x32.png", type: "image/png", sizes: "32x32" },
      { url: "/favicon-16x16.png", type: "image/png", sizes: "16x16" },
      { url: "/icon-192.png", type: "image/png", sizes: "192x192" },
    ],
    apple: [
      { url: "/apple-touch-icon.png", sizes: "180x180", type: "image/png" },
    ],
    shortcut: "/favicon.ico",
  },
  openGraph: {
    type: "website",
    locale: "zh_TW",
    url: "/",
    siteName: "影視戴爾瑞",
    title: "影視戴爾瑞 | 電影影集心得分享",
    description:
      "紀錄影視感動瞬間。分享電影、影集心得，喜歡的朋友快到 FB 給【影視戴爾瑞】一個讚！",
    images: [
      {
        url: "/logo.jpg",
        width: 1024,
        height: 1024,
        alt: "影視戴爾瑞 Logo",
      },
    ],
  },
  twitter: {
    card: "summary_large_image",
    title: "影視戴爾瑞",
    description: "紀錄影視感動瞬間。分享電影、影集心得。",
  },
  robots: {
    index: true,
    follow: true,
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  const websiteJsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "影視戴爾瑞",
    alternateName: ["Movies Diary", "bh's movie diary", "bhmoviediary"],
    url: siteUrl,
  };

  return (
    <html lang="zh-TW" className="scroll-smooth">
      <head>
        {/* ── 原生 AdSense 程式碼片段（直接注入 <head>） ── */}
        <script
          async
          src="https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=ca-pub-1840753808001223"
          crossOrigin="anonymous"
        ></script>
      </head>
      <body className="flex min-h-screen flex-col bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100 font-sans">
        <Header />
        <main className="flex-1">{children}</main>
        <Footer />

        {/* ── GA4 追蹤碼 ── */}
        <GoogleAnalytics gaId="G-93Q9T0VBMF" />

        {/* ── Vercel Speed Insights ── */}
        <SpeedInsights />
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(websiteJsonLd),
          }}
        />
      </body>
    </html>
  );
}