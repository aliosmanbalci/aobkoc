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
        // Tüm yanıtlar için güvenlik başlıkları.
        // Tam bir Content-Security-Policy (betik kısıtı) yok: nonce'lu CSP her sayfayı istek anında çizmeyi gerektirir,
        // Cache Components / kısmi önceden çizimle çakışır. Buradaki CSP yalnızca betik dışı kuralları koyar.
        source: "/:yol*",
        headers: [
          // Başka bir site uygulamayı çerçeve (iframe) içine alamaz (tıklama tuzağına karşı).
          { key: "X-Frame-Options", value: "DENY" },
          {
            key: "Content-Security-Policy",
            value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'",
          },
          // Tarayıcı dosya türünü tahmin etmeye çalışmaz.
          { key: "X-Content-Type-Options", value: "nosniff" },
          // Başka sitelere yalnızca alan adı gider, sayfa yolu ve ?t= gibi parametreler gitmez.
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          // Mikrofon, konum ve benzeri izinler kapalı. Kamera yalnızca uygulamanın kendisi için
          // (fotoğraf yükleme dosya seçiciyle yapılır; izin gerekmez ama ileride kapanmasın).
          {
            key: "Permissions-Policy",
            value: "camera=(self), microphone=(), geolocation=(), payment=(), usb=(), browsing-topics=()",
          },
          // Yalnızca https (Vercel adresinde zaten var; özel alan adına geçilirse de geçerli kalsın).
          { key: "Strict-Transport-Security", value: "max-age=63072000" },
        ],
      },
      {
        // Davet ve şifre yenileme sayfaları: adreste tek kullanımlık kod, sayfada hesabın e-postası var.
        // Hiçbir yerde (tarayıcı, CDN) saklanmaz ve hiçbir isteğe adres bilgisi eklenmez.
        source: "/(davet|sifre-yenile)",
        headers: [
          { key: "Cache-Control", value: "private, no-cache, no-store, max-age=0, must-revalidate" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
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
