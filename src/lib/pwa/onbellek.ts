/**
 * Tarayıcı tarafı: service worker'ın kişisel önbelleği (öğrencinin Bugün / Hafta / Gün sayfalarının son hâli).
 * Önbellek adları public/sw.js ile aynıdır ("kisisel-v<n>"); orası değişirse burası da değişir.
 */
const KISISEL_ONEK = "kisisel-";

/** Çıkışta ve giriş sayfasında: kişisel önbelleği siler. Güvenli bağlantı (https/localhost) yoksa bir şey yapmaz. */
export async function kisiselOnbellegiTemizle(): Promise<void> {
  try {
    if (typeof caches === "undefined") return;
    const adlar = await caches.keys();
    await Promise.all(adlar.filter((a) => a.startsWith(KISISEL_ONEK)).map((a) => caches.delete(a)));
  } catch {
    // Önbellek erişilemiyorsa (ör. gizli sekme) silinecek bir şey de yoktur.
  }
}

let zamanlayici: ReturnType<typeof setTimeout> | undefined;

/**
 * Açık sayfanın güncel hâlini çevrimdışı görüntüleme için kaydettirir (service worker arka planda indirir).
 * Art arda gelen istekler birleştirilir: son değişiklikten 3 sn sonra bir kez çalışır.
 */
export function kopyayiKaydet(): void {
  if (typeof navigator === "undefined" || !navigator.serviceWorker?.controller || !navigator.onLine) return;
  if (document.documentElement.dataset.cevrimdisiKopya) return;
  clearTimeout(zamanlayici);
  zamanlayici = setTimeout(() => {
    navigator.serviceWorker.controller?.postMessage({
      tur: "kopyaKaydet",
      yollar: [location.pathname + location.search],
    });
  }, 3000);
}
