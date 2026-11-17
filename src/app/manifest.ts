import type { MetadataRoute } from "next";
import { tr } from "@/lib/i18n/tr";
import { MARKA_RENGI, UST_CUBUK_RENGI } from "@/lib/tema";

/**
 * Web uygulaması bildirgesi (/manifest.webmanifest). Ana ekrandan "/" açılır: proxy girişli öğrenciyi "Bugün"e,
 * koçu panele, girişsizi giriş sayfasına yönlendirir (internet yoksa service worker son "Bugün"ü gösterir).
 * `id` sabit kalmalı: değişirse telefonlar onu başka bir uygulama sayar (Faz 2'de bildirim izinleri de buna bağlı).
 */
export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: tr.uygulama.uzunAd,
    short_name: tr.uygulama.ad,
    description: tr.uygulama.aciklama,
    lang: "tr",
    dir: "ltr",
    start_url: "/",
    scope: "/",
    display: "standalone",
    // Android açılış ekranı: lacivert zemin + simge (telefon açık temada da koyu temada da aynı).
    background_color: MARKA_RENGI,
    theme_color: UST_CUBUK_RENGI.acik,
    categories: ["education", "productivity"],
    icons: [
      { src: "/simgeler/192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/simgeler/512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/simgeler/maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}
