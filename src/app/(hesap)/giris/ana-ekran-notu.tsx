"use client";

import { Smartphone } from "lucide-react";
import { useEffect, useSyncExternalStore } from "react";
import { tr } from "@/lib/i18n/tr";
import { kisiselOnbellegiTemizle } from "@/lib/pwa/onbellek";
import { uygulamaOlarakAcik } from "@/lib/pwa/ortam";

const sabitAbone = () => () => {};

/**
 * Giriş sayfası açılınca bu cihazdaki çevrimdışı kopyalar (önceki kişinin sayfaları) silinir.
 * Ana ekrandan açıldıysa kısa bir not: iPhone'da ana ekran uygulaması Safari'deki oturumu görmeyebilir.
 */
export function AnaEkranNotu() {
  const uygulama = useSyncExternalStore(sabitAbone, uygulamaOlarakAcik, () => false);

  useEffect(() => {
    void kisiselOnbellegiTemizle();
  }, []);

  if (!uygulama) return null;
  return (
    <p className="flex items-start gap-2 rounded-lg bg-muted p-3 text-sm">
      <Smartphone className="mt-0.5 size-4 shrink-0" aria-hidden />
      {tr.giris.anaEkranNotu}
    </p>
  );
}
