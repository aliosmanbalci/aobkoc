import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // `npm run dev:yerel -- --telefon`: telefondan bilgisayarın ağ adresiyle açılan geliştirme sunucusu.
  // Next 16, localhost dışından gelen geliştirme isteklerini (sayfanın kendi betikleri dahil) varsayılan olarak engeller.
  allowedDevOrigins: process.env.TELEFON_ADRESI ? [process.env.TELEFON_ADRESI] : [],
  partialPrefetching: true,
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
