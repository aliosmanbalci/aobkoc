/*
 * YKS Koçluk service worker.
 *
 * Adresi (/sw.js) hiç değişmez: web push abonelikleri bu kayda bağlıdır.
 * Dosya tarayıcıda saklanmaz (next.config.ts → headers); içeriği değişince tarayıcı yeni sürümü
 * kendiliğinden kurar ve hemen devreye alır (skipWaiting + clients.claim). Önbellekteki her şey sürümden
 * bağımsız olduğu için bu güvenlidir: sayfalar her zaman önce internetten gelir.
 *
 * Ne yapar:
 *  - /_next/static: kod, stil ve yazı tipi dosyaları önce önbellekten (adları her sürümde değişir).
 *  - Öğrencinin Bugün / Hafta / Gün sayfaları: önce internetten; gelen hâl "kisisel" önbelleğe yazılır.
 *    İnternet yoksa son kaydedilen hâl verilir ve <html>'e data-cevrimdisi-kopya="<kaydedilme anı>" eklenir;
 *    sayfa bunu görünce salt okunur açılır (src/components/pwa/baglanti.tsx).
 *  - Diğer sayfalar internet yoksa /cevrimdisi sayfasını gösterir. Koç sayfaları hiç saklanmaz.
 *  - Başka adrese (Supabase) giden hiçbir isteğe dokunmaz: veriler, fotoğraflar ve imzalı bağlantılar saklanmaz.
 *  - Kişisel önbellek çıkışta ve giriş sayfası açılınca silinir.
 *  - Bildirimler: "push" gelince bildirimi gösterir, dokununca ilgili sayfayı açar (aşağıda).
 *
 * Önbellek adları değişirse src/lib/pwa/onbellek.ts de güncellenir.
 */

const SURUM = 1;
const STATIK = `statik-v${SURUM}`;
const KISISEL = `kisisel-v${SURUM}`;
const UYGULAMA = `uygulama-v${SURUM}`;
const CEVRIMDISI = "/cevrimdisi";
/** Eski sürümlerin dosyaları birikmesin: en eski kayıtlar silinir. */
const STATIK_SINIR = 400;
/** Çevrimdışı görüntülenebilen (kişisel) sayfalar. */
const KISISEL_YOL = /^\/(bugun|hafta|gun\/\d{4}-\d{2}-\d{2})$/;

self.addEventListener("install", (olay) => {
  olay.waitUntil(
    (async () => {
      await cevrimdisiSayfasiniKaydet();
      await self.skipWaiting();
    })(),
  );
});

self.addEventListener("activate", (olay) => {
  olay.waitUntil(
    (async () => {
      const gecerli = [STATIK, KISISEL, UYGULAMA];
      for (const ad of await caches.keys()) {
        if (!gecerli.includes(ad)) await caches.delete(ad);
      }
      await self.clients.claim();
    })(),
  );
});

self.addEventListener("fetch", (olay) => {
  const istek = olay.request;
  if (istek.method !== "GET") return;
  const url = new URL(istek.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith("/_next/static/")) {
    olay.respondWith(statikDosya(istek));
  } else if (istek.mode === "navigate") {
    olay.respondWith(sayfa(olay, url));
  }
});

self.addEventListener("message", (olay) => {
  const veri = olay.data;
  if (!veri || typeof veri !== "object") return;
  if (veri.tur === "kopyaKaydet" && Array.isArray(veri.yollar)) {
    olay.waitUntil(Promise.all(veri.yollar.slice(0, 3).map(yolKaydet)));
  } else if (veri.tur === "kisiselTemizle") {
    olay.waitUntil(caches.delete(KISISEL));
  }
});

// ---------------------------------------------------------------------------
// Bildirimler (web push). İçerik sunucuda üretilir (src/lib/bildirim/icerik.ts): { baslik, govde, adres, etiket }.
// Kısa sabit cümlelerdir; yorum metni, görev ayrıntısı, not veya sayı içermez.
// Aynı etiketli yeni bildirim (ör. aynı görevdeki ikinci yorum) eskisinin yerine geçer.
// ---------------------------------------------------------------------------

self.addEventListener("push", (olay) => {
  let veri = {};
  try {
    veri = olay.data ? olay.data.json() : {};
  } catch {
    veri = {};
  }
  const baslik = typeof veri.baslik === "string" && veri.baslik ? veri.baslik : "YKS Koçluk";
  const etiket = typeof veri.etiket === "string" && veri.etiket ? veri.etiket : undefined;
  olay.waitUntil(
    self.registration.showNotification(baslik, {
      body: typeof veri.govde === "string" ? veri.govde : "",
      icon: "/simgeler/192.png",
      lang: "tr",
      tag: etiket,
      renotify: Boolean(etiket),
      data: { adres: guvenliAdres(veri.adres) },
    }),
  );
});

/** Bildirime dokununca ilgili sayfa açılır; uygulama zaten açıksa o pencere kullanılır. */
self.addEventListener("notificationclick", (olay) => {
  olay.notification.close();
  const adres = new URL(guvenliAdres(olay.notification.data && olay.notification.data.adres), self.location.origin).href;
  olay.waitUntil(
    (async () => {
      const pencereler = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
      const pencere = pencereler.find((p) => new URL(p.url).origin === self.location.origin);
      if (pencere) {
        try {
          await pencere.focus();
        } catch {
          // Odaklanamazsa yine de sayfayı değiştirmeyi dener.
        }
        try {
          if (await pencere.navigate(adres)) return;
        } catch {
          // Pencere bu service worker'a bağlı değilse navigate çalışmaz: yeni pencere açılır.
        }
      }
      await self.clients.openWindow(adres);
    })(),
  );
});

/** Yalnızca bu sitedeki bir yol ("/..."); başka her şey ana sayfaya ("/") döner. */
function guvenliAdres(adres) {
  return typeof adres === "string" && adres.startsWith("/") && !adres.startsWith("//") && !adres.includes("\\")
    ? adres
    : "/";
}

// ---------------------------------------------------------------------------

async function statikDosya(istek) {
  const onbellek = await caches.open(STATIK);
  const kayitli = await onbellek.match(istek);
  if (kayitli) return kayitli;
  const yanit = await fetch(istek);
  if (yanit.ok && yanit.type === "basic") {
    await onbellek.put(istek, yanit.clone());
    kirp(onbellek);
  }
  return yanit;
}

async function kirp(onbellek) {
  const anahtarlar = await onbellek.keys();
  const fazla = anahtarlar.length - STATIK_SINIR;
  for (let i = 0; i < fazla; i++) await onbellek.delete(anahtarlar[i]);
}

async function sayfa(olay, url) {
  try {
    const yanit = await fetch(olay.request);
    if (KISISEL_YOL.test(url.pathname)) {
      olay.waitUntil(kopyala(url, yanit.clone()));
    } else if (url.pathname === "/giris" && yanit.ok) {
      // Giriş sayfası açıldıysa oturum yok: önceki kişinin sayfaları silinir.
      olay.waitUntil(caches.delete(KISISEL));
    }
    return yanit;
  } catch {
    // İnternet yok (veya sunucuya ulaşılamıyor).
    const kopya = await kopyaBul(url);
    if (kopya) return kopya;
    const sayfaYok = await caches.match(CEVRIMDISI, { cacheName: UYGULAMA });
    return sayfaYok ?? Response.error();
  }
}

/** Yalnızca oturum açık öğrencinin gerçekten açılan sayfası saklanır (yönlendirme, hata, başka içerik değil). */
async function kopyala(url, yanit) {
  if (!yanit.ok || yanit.type !== "basic" || yanit.redirected) return;
  if (!(yanit.headers.get("content-type") ?? "").includes("text/html")) return;
  const govde = await yanit.blob();
  const onbellek = await caches.open(KISISEL);
  await onbellek.put(
    url.pathname + url.search,
    new Response(govde, {
      headers: { "content-type": "text/html; charset=utf-8", "x-kaydedilme": new Date().toISOString() },
    }),
  );
}

async function kopyaBul(url) {
  const onbellek = await caches.open(KISISEL);
  // Ana ekran simgesi "/" adresini açar; öğrencinin "/" sayfası Bugün'dür.
  const anahtar = url.pathname === "/" ? "/bugun" : url.pathname + url.search;
  const kayitli = await onbellek.match(anahtar);
  if (!kayitli) return null;
  const zaman = kayitli.headers.get("x-kaydedilme") ?? "";
  const metin = (await kayitli.text()).replace(/<html\b/i, `<html data-cevrimdisi-kopya="${zaman}"`);
  return new Response(metin, { headers: { "content-type": "text/html; charset=utf-8" } });
}

/** Sayfa açıkken (ör. işaretlemeden sonra) güncel hâli arka planda kaydeder. */
async function yolKaydet(yol) {
  if (typeof yol !== "string") return;
  const url = new URL(yol, self.location.origin);
  if (url.origin !== self.location.origin || !KISISEL_YOL.test(url.pathname)) return;
  try {
    const yanit = await fetch(url, { credentials: "same-origin", redirect: "manual", cache: "no-store" });
    await kopyala(url, yanit);
  } catch {
    // İnternet yoksa önceki kopya kalır.
  }
}

/** Çevrimdışı sayfası ve onun kod/stil dosyaları kurulumda saklanır. */
async function cevrimdisiSayfasiniKaydet() {
  const yanit = await fetch(CEVRIMDISI, { cache: "reload" });
  if (!yanit.ok) return;
  const metin = await yanit.clone().text();
  await (await caches.open(UYGULAMA)).put(CEVRIMDISI, yanit);
  const dosyalar = [...new Set(metin.match(/\/_next\/static\/[^"'\s)\\]+/g) ?? [])];
  const statik = await caches.open(STATIK);
  await Promise.all(
    dosyalar.map(async (yol) => {
      try {
        const d = await fetch(yol);
        if (d.ok) await statik.put(yol, d);
      } catch {
        // Bir dosya alınamazsa sayfa yine açılır (biçimsiz olabilir).
      }
    }),
  );
}
