"use client";

import { RefreshCw } from "lucide-react";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { tr } from "@/lib/i18n/tr";
import { alanDegistiIsaretle, alanDegisikliginiUnut, mesgulMu } from "@/lib/pwa/mesgul";
import { bugun } from "@/lib/tarih/hafta";

/** Bu kadar arka planda kalınca ön plana dönüşte ekran yenilenir. */
const BEKLEME_MS = 5 * 60_000;

/**
 * Ana ekrandan açılan uygulama çoğu zaman kaldığı yerden açılır (iPhone sayfayı yeniden yüklemez):
 * öğrenci ertesi sabah dünün "Bugün"ünü görmesin diye, uygulama 5 dakikadan uzun arka planda kaldıysa veya
 * gün (Türkiye saatiyle) değiştiyse ön plana gelince sayfa verisi yenilenir.
 *
 * Veri kaybı olmasın: pencere açıksa, bir alana yazılmışsa veya fotoğraf yükleniyorsa kendiliğinden yenilenmez;
 * yerine üstte "Yenilemek için dokun" şeridi çıkar. (router.refresh yalnızca sunucu verisini yeniler; ekrandaki
 * pencereler ve yazılanlar yerinde kalır. Şeride dokunmak da aynı şeyi yapar.)
 */
export function OnPlanYenileme() {
  const router = useRouter();
  const yol = usePathname();
  const [serit, setSerit] = useState(false);

  // Başka sayfaya geçildiyse önceki sayfada yazılanlar artık bu sayfayı ilgilendirmez.
  useEffect(() => {
    alanDegisikliginiUnut();
  }, [yol]);

  useEffect(() => {
    let gizlendi: { an: number; gun: string } | null = null;

    const gorunurluk = () => {
      if (document.visibilityState === "hidden") {
        gizlendi = { an: Date.now(), gun: bugun() };
        return;
      }
      if (!gizlendi) return;
      const eskidi = Date.now() - gizlendi.an > BEKLEME_MS || bugun() !== gizlendi.gun;
      gizlendi = null;
      // Çevrimdışıyken yenileme işe yaramaz; bağlantı gelince BaglantiIzleyici yeniler.
      if (!eskidi || !navigator.onLine || document.documentElement.dataset.cevrimdisiKopya) return;
      if (mesgulMu()) setSerit(true);
      else router.refresh();
    };
    // Sayfadaki (pencere dışındaki) bir alana yazıldı: gönderilene kadar kaydedilmemiş sayılır.
    // Pencerelerin içi ayrıca sayılmaz; açık pencere zaten meşgul demektir. Arama kutusu sayılmaz.
    const yazildi = (e: Event) => {
      const alan = e.target;
      if (!(alan instanceof HTMLInputElement || alan instanceof HTMLTextAreaElement || alan instanceof HTMLSelectElement)) return;
      if (alan.type === "search" || alan.closest('[role="dialog"], [role="alertdialog"]')) return;
      alanDegistiIsaretle();
    };
    const gonderildi = () => alanDegisikliginiUnut();

    document.addEventListener("visibilitychange", gorunurluk);
    document.addEventListener("input", yazildi, true);
    document.addEventListener("submit", gonderildi, true);
    return () => {
      document.removeEventListener("visibilitychange", gorunurluk);
      document.removeEventListener("input", yazildi, true);
      document.removeEventListener("submit", gonderildi, true);
    };
  }, [router]);

  if (!serit) return null;
  return (
    <button
      type="button"
      onClick={() => {
        setSerit(false);
        router.refresh();
      }}
      className="sticky top-0 z-30 flex w-full items-center justify-center gap-2 bg-primary px-4 py-2.5 text-sm font-medium text-primary-foreground outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <RefreshCw className="size-4" aria-hidden />
      {tr.pwa.yenile.serit}
    </button>
  );
}
