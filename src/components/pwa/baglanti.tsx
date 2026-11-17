"use client";

import { WifiOff } from "lucide-react";
import { useRouter } from "next/navigation";
import { useEffect, useSyncExternalStore } from "react";
import { cn } from "cn";
import { tr } from "@/lib/i18n/tr";
import { anMetni } from "@/lib/tarih/bicim";

/*
 * İnternet bağlantısı ve çevrimdışı kopya.
 * - Canlı sayfa: tarayıcı "bağlantı yok" deyince (offline olayı) değişiklik yapan düğmeler kapanır, bant çıkar;
 *   bağlantı gelince sayfa verisi yenilenir.
 * - Çevrimdışı kopya: service worker internet yokken öğrencinin son kaydedilen sayfasını verirse <html>'de
 *   data-cevrimdisi-kopya="<kaydedilme anı>" olur. Sayfa salt okunurdur; bağlantı gelince tümüyle yeniden yüklenir.
 */

function cevrimiciAbone(d: () => void) {
  window.addEventListener("online", d);
  window.addEventListener("offline", d);
  return () => {
    window.removeEventListener("online", d);
    window.removeEventListener("offline", d);
  };
}

const sabitAbone = () => () => {};
const kopyaZamani = () => document.documentElement.dataset.cevrimdisiKopya || null;

function useCevrimici(): boolean {
  return useSyncExternalStore(cevrimiciAbone, () => navigator.onLine, () => true);
}

/** Bu sayfa, internet yokken açılan kayıtlı bir kopya mı? (Kaydedilme anı; değilse null.) */
function useKopyaZamani(): string | null {
  return useSyncExternalStore(sabitAbone, kopyaZamani, () => null);
}

/** Değişiklik yapan düğmeler kapalı olmalı mı? */
export function useCevrimdisi(): boolean {
  const cevrimici = useCevrimici();
  const kopya = useKopyaZamani();
  return !cevrimici || kopya !== null;
}

/**
 * Bağlantı geri gelince: canlı sayfada veriyi yeniler; kopyada sayfayı internetten yeniden yükler.
 * Kopyada tarayıcının "online" olayına tam güvenilmez (Wi-Fi var ama internet yok olabilir): sunucuya 10 sn'de bir sorulur.
 */
export function BaglantiIzleyici() {
  const router = useRouter();
  const cevrimici = useCevrimici();
  const kopya = useKopyaZamani();

  useEffect(() => {
    if (kopya) return;
    const geldi = () => router.refresh();
    window.addEventListener("online", geldi);
    return () => window.removeEventListener("online", geldi);
  }, [kopya, router]);

  useEffect(() => {
    if (!kopya || !cevrimici) return;
    let iptal = false;
    const dene = async () => {
      try {
        const yanit = await fetch("/manifest.webmanifest", { method: "HEAD", cache: "no-store" });
        if (yanit.ok && !iptal) location.reload();
      } catch {
        // Hâlâ bağlantı yok.
      }
    };
    dene();
    const zamanlayici = setInterval(dene, 10_000);
    return () => {
      iptal = true;
      clearInterval(zamanlayici);
    };
  }, [kopya, cevrimici]);

  return null;
}

/** Sayfanın üstündeki "İnternet bağlantısı yok" bandı. Bağlantı varken görünmez. */
export function CevrimdisiBandi({ className }: { className?: string }) {
  const cevrimici = useCevrimici();
  const kopya = useKopyaZamani();
  if (cevrimici && !kopya) return null;
  return (
    <p
      role="status"
      className={cn(
        "flex items-start gap-2 rounded-xl border border-amber-300 bg-amber-50 p-3 text-sm text-amber-950 dark:border-amber-800 dark:bg-amber-950/40 dark:text-amber-100",
        className,
      )}
    >
      <WifiOff className="mt-0.5 size-4 shrink-0" aria-hidden />
      {kopya ? tr.pwa.cevrimdisi.kopya(anMetni(kopya)) : tr.pwa.cevrimdisi.canli}
    </p>
  );
}

/**
 * İçindeki tüm düğme ve alanları bağlantı yokken kapatır (<fieldset disabled>). Bağlantılar (menü, hafta geçişi)
 * çalışmaya devam eder. Pencereler sayfanın dışında açıldığı için etkilenmez; ama onları açan düğmeler kapanır.
 */
export function CevrimdisiAlan({ children, className }: { children: React.ReactNode; className?: string }) {
  const cevrimdisi = useCevrimdisi();
  return (
    <fieldset disabled={cevrimdisi} className={cn("m-0 min-w-0 border-0 p-0", className)}>
      {children}
    </fieldset>
  );
}
