"use client";

import { useEffect, useSyncExternalStore } from "react";

/** Android Chrome'un "uygulamayı yükle" isteği (standart dışı; yalnızca Chromium). */
type YuklemeIstegi = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: string }> };

let yuklemeIstegi: YuklemeIstegi | null = null;
const dinleyiciler = new Set<() => void>();
const bildir = () => dinleyiciler.forEach((d) => d());

/**
 * Kök düzende bir kez:
 *  - Yayın sürümünde service worker'ı kaydeder (/sw.js, kapsam "/"); uygulama ön plana dönünce yeni sürümü sorar.
 *  - Geliştirmede (next dev) önceki denemelerden kalan kaydı ve önbellekleri kaldırır: eski dosyalar
 *    geliştirilen kodun önüne geçmesin.
 *  - Android Chrome'un yükleme isteğini saklar (ana ekran kartındaki "Yükle" düğmesi için).
 * Service worker yalnızca güvenli bağlantıda (https veya localhost) çalışır; telefondan http ile açınca kaydedilmez.
 */
export function SwKaydi() {
  useEffect(() => {
    const istekGeldi = (e: Event) => {
      e.preventDefault();
      yuklemeIstegi = e as YuklemeIstegi;
      bildir();
    };
    const yuklendi = () => {
      yuklemeIstegi = null;
      bildir();
    };
    window.addEventListener("beforeinstallprompt", istekGeldi);
    window.addEventListener("appinstalled", yuklendi);

    const sw = navigator.serviceWorker;
    let gorunurlukDegisti: (() => void) | undefined;
    if (sw && window.isSecureContext) {
      if (process.env.NODE_ENV === "production") {
        sw.register("/sw.js", { scope: "/", updateViaCache: "none" }).catch((h) =>
          console.error("[pwa] service worker kaydedilemedi", h),
        );
        gorunurlukDegisti = () => {
          if (document.visibilityState === "visible") sw.getRegistration().then((k) => k?.update()).catch(() => {});
        };
        document.addEventListener("visibilitychange", gorunurlukDegisti);
      } else {
        sw.getRegistrations().then((kayitlar) => kayitlar.forEach((k) => k.unregister()));
        caches?.keys().then((adlar) => adlar.forEach((a) => caches.delete(a)));
      }
    }

    return () => {
      window.removeEventListener("beforeinstallprompt", istekGeldi);
      window.removeEventListener("appinstalled", yuklendi);
      if (gorunurlukDegisti) document.removeEventListener("visibilitychange", gorunurlukDegisti);
    };
  }, []);
  return null;
}

function abone(d: () => void) {
  dinleyiciler.add(d);
  return () => dinleyiciler.delete(d);
}

/** Android Chrome izin verdiyse tek dokunuşla yükleme; yoksa null. */
export function useYuklemeIstegi(): (() => Promise<void>) | null {
  const istek = useSyncExternalStore(abone, () => yuklemeIstegi, () => null);
  if (!istek) return null;
  return async () => {
    await istek.prompt();
    await istek.userChoice;
    yuklemeIstegi = null;
    bildir();
  };
}
