"use client";

import { usePathname, useSearchParams } from "next/navigation";
import { useEffect } from "react";
import { kopyayiKaydet } from "@/lib/pwa/onbellek";

/**
 * Öğrenci sayfası açıldıkça (Bugün, Hafta, Gün; hafta değiştirme dahil) güncel hâlini çevrimdışı görüntüleme için
 * kaydettirir. İşaretleme sonrası kayıt GorevListesi'ndedir. Service worker yoksa (http, geliştirme) bir şey yapmaz.
 */
export function KopyaKaydi() {
  const yol = usePathname();
  const arama = useSearchParams();
  useEffect(() => {
    kopyayiKaydet();
  }, [yol, arama]);
  return null;
}
