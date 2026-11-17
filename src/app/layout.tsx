import type { Metadata, Viewport } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import { BaglantiIzleyici } from "@/components/pwa/baglanti";
import { SwKaydi } from "@/components/pwa/sw-kaydi";
import { TemaIzleyici } from "@/components/tema/tema";
import { tr } from "@/lib/i18n/tr";
import { ACILIS_EKRANLARI, acilisAdi } from "@/lib/pwa/simge";
import { TEMA_BETIGI, UST_CUBUK_RENGI } from "@/lib/tema";
import "./globals.css";

const geistSans = Geist({
  variable: "--font-sans",
  subsets: ["latin", "latin-ext"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin", "latin-ext"],
});

export const metadata: Metadata = {
  title: tr.uygulama.ad,
  description: tr.uygulama.aciklama,
  applicationName: tr.uygulama.ad,
  // Simgeler: src/app/icon.tsx, apple-icon.tsx; bildirge: manifest.ts.
  appleWebApp: {
    capable: true,
    title: tr.uygulama.ad,
    statusBarStyle: "default",
    startupImage: ACILIS_EKRANLARI.map((e) => ({
      url: `/acilis/${acilisAdi(e)}`,
      media: `(device-width: ${e.g}px) and (device-height: ${e.y}px) and (-webkit-device-pixel-ratio: ${e.o}) and (orientation: portrait)`,
    })),
  },
  // iPhone soru sayılarını ve tarihleri telefon numarası sanıp bağlantıya çevirmesin.
  formatDetection: { telephone: false, date: false, address: false, email: false },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  // Ana ekrandan açılınca sayfa çentik ve alt çubuk dahil tüm ekrana uzanır; boşluklar env(safe-area-inset-*) ile.
  viewportFit: "cover",
  // Elle seçilen tema bu renkleri tarayıcıda değiştirir (src/components/tema/tema.tsx).
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: UST_CUBUK_RENGI.acik },
    { media: "(prefers-color-scheme: dark)", color: UST_CUBUK_RENGI.koyu },
  ],
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="tr"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
      // Tema betiği <html>'e "dark" sınıfını, service worker çevrimdışı kopyada data-cevrimdisi-kopya'yı ekler.
      suppressHydrationWarning
    >
      <head>
        {/* Sayfa çizilmeden önce temayı uygular: koyu temada beyaz yanıp sönme olmaz. */}
        <script dangerouslySetInnerHTML={{ __html: TEMA_BETIGI }} />
      </head>
      <body className="min-h-full flex flex-col">
        {children}
        <TemaIzleyici />
        <SwKaydi />
        <BaglantiIzleyici />
      </body>
    </html>
  );
}
