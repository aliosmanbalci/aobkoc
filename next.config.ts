import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // `npm run dev:yerel -- --telefon`: telefondan bilgisayarın ağ adresiyle açılan geliştirme sunucusu.
  // Next 16, localhost dışından gelen geliştirme isteklerini (sayfanın kendi betikleri dahil) varsayılan olarak engeller.
  allowedDevOrigins: process.env.TELEFON_ADRESI ? [process.env.TELEFON_ADRESI] : [],
  partialPrefetching: true,
  // Yeni sürüm yayınlanınca eski sürümle açık kalmış telefon, bir sonraki geçişte sayfayı tümüyle yeniler
  // (sürüm uyuşmazlığı). Vercel her yayına ayrı kimlik verir; yerelde tanımsızdır.
  deploymentId: process.env.VERCEL_DEPLOYMENT_ID || undefined,
  async headers() {
    return [
      {
        // Service worker tarayıcıda saklanmaz: yeni sürüm her açılışta fark edilir.
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
