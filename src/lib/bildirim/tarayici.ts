/*
 * Tarayıcı tarafı: bu cihazda bildirim durumu, açma ve kapatma. Yalnızca tarayıcıda çağrılır.
 * Service worker yalnızca yayın sürümünde ve güvenli bağlantıda kayıtlıdır (src/components/pwa/sw-kaydi.tsx);
 * kayıt yoksa bildirim "desteklenmiyor" sayılır.
 */
import { cihazTuru, uygulamaOlarakAcik } from "@/lib/pwa/ortam";
import { VAPID_ACIK_ANAHTAR } from "./acik-anahtar";
import { aboneligiKaydet, aboneligiSil } from "./eylemler";

export type BildirimDurumu =
  /** Sunucuda anahtar yok: seçenek hiç gösterilmez. */
  | "anahtarYok"
  | "desteklenmiyor"
  /** iPhone'da Safari'den açık: önce ana ekrana eklenmeli. */
  | "anaEkran"
  | "reddedildi"
  | "acik"
  | "kapali";

/** Service worker kaydını bekler (ilk açılışta kayıt biraz sonra tamamlanır); yoksa null. */
async function swKaydi(sure = 3000): Promise<ServiceWorkerRegistration | null> {
  if (!("serviceWorker" in navigator) || !window.isSecureContext) return null;
  const kayit = await navigator.serviceWorker.getRegistration();
  if (kayit) return kayit;
  return Promise.race([
    navigator.serviceWorker.ready,
    new Promise<null>((coz) => setTimeout(() => coz(null), sure)),
  ]);
}

function destekVar(): boolean {
  return "serviceWorker" in navigator && "PushManager" in window && "Notification" in window;
}

export async function bildirimDurumu(): Promise<BildirimDurumu> {
  if (!VAPID_ACIK_ANAHTAR) return "anahtarYok";
  // iPhone Safari bildirimi yalnızca ana ekrana eklenmiş uygulamada destekler (iOS 16.4+).
  if (cihazTuru() === "iphone" && !uygulamaOlarakAcik()) return "anaEkran";
  if (!destekVar()) return "desteklenmiyor";
  const kayit = await swKaydi();
  if (!kayit?.pushManager) return "desteklenmiyor";
  if (Notification.permission === "denied") return "reddedildi";
  const abonelik = await kayit.pushManager.getSubscription().catch(() => null);
  return abonelik && Notification.permission === "granted" ? "acik" : "kapali";
}

function base64UrlCoz(metin: string): Uint8Array<ArrayBuffer> {
  const dolgu = "=".repeat((4 - (metin.length % 4)) % 4);
  const ham = atob((metin + dolgu).replace(/-/g, "+").replace(/_/g, "/"));
  const dizi = new Uint8Array(new ArrayBuffer(ham.length));
  for (let i = 0; i < ham.length; i++) dizi[i] = ham.charCodeAt(i);
  return dizi;
}

function ayniAnahtar(a: ArrayBuffer | null | undefined, b: Uint8Array): boolean {
  if (!a) return false;
  const x = new Uint8Array(a);
  return x.length === b.length && x.every((v, i) => v === b[i]);
}

function veriAl(abonelik: PushSubscription) {
  const j = abonelik.toJSON();
  return { endpoint: abonelik.endpoint, p256dh: j.keys?.p256dh ?? "", auth: j.keys?.auth ?? "" };
}

/**
 * "Bildirimleri aç": izin penceresi YALNIZCA bu çağrıyla (kullanıcı dokununca) açılır.
 * Safari izni ancak dokunuşun hemen ardından sorar; bu yüzden ilk iş izin istenir.
 */
export async function bildirimleriAc(): Promise<BildirimDurumu> {
  const izin = await Notification.requestPermission();
  if (izin === "denied") return "reddedildi";
  if (izin !== "granted") return "kapali";

  const kayit = await swKaydi();
  if (!kayit?.pushManager) return "desteklenmiyor";
  const anahtar = base64UrlCoz(VAPID_ACIK_ANAHTAR);

  let abonelik = await kayit.pushManager.getSubscription();
  // Anahtar değiştiyse eski abonelik kullanılamaz.
  if (abonelik && !ayniAnahtar(abonelik.options.applicationServerKey, anahtar)) {
    await aboneligiSil(abonelik.endpoint).catch(() => {});
    await abonelik.unsubscribe().catch(() => false);
    abonelik = null;
  }
  abonelik ??= await kayit.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: anahtar });

  const sonuc = await aboneligiKaydet(veriAl(abonelik));
  if (sonuc.hata) {
    await abonelik.unsubscribe().catch(() => false);
    throw new Error(sonuc.hata);
  }
  return "acik";
}

/** "Bildirimleri kapat": önce sunucudaki kayıt, sonra tarayıcıdaki abonelik silinir. */
export async function bildirimleriKapat(): Promise<BildirimDurumu> {
  const kayit = await swKaydi();
  const abonelik = await kayit?.pushManager?.getSubscription().catch(() => null);
  if (abonelik) {
    await aboneligiSil(abonelik.endpoint);
    await abonelik.unsubscribe().catch(() => false);
  }
  return "kapali";
}

/**
 * Çıkışta: bu cihazın aboneliği hem tabloda hem tarayıcıda silinir (oturum hâlâ açıkken).
 * Hiçbir zaman hata vermez ve en fazla `sure` ms bekler; çıkışı engellemez.
 */
export async function cikistaAboneligiBirak(sure = 3000): Promise<void> {
  if (!VAPID_ACIK_ANAHTAR || !("serviceWorker" in navigator)) return;
  const is = (async () => {
    const kayit = await navigator.serviceWorker.getRegistration();
    const abonelik = await kayit?.pushManager?.getSubscription();
    if (!abonelik) return;
    await aboneligiSil(abonelik.endpoint).catch(() => {});
    await abonelik.unsubscribe().catch(() => false);
  })().catch(() => {});
  await Promise.race([is, new Promise((coz) => setTimeout(coz, sure))]);
}

let esitlendi = false;

/**
 * Uygulama açılınca (sayfa yüklemesi başına bir kez): bu tarayıcıda abonelik varsa sunucudaki kaydı tazeler.
 * Aynı tarayıcıya başka bir hesapla girildiyse kayıt şimdiki kişiye taşınır (önceki kişinin bildirimi buraya gelmez).
 */
export async function aboneligiEsitle(): Promise<void> {
  if (esitlendi || !VAPID_ACIK_ANAHTAR || !destekVar() || Notification.permission !== "granted") return;
  esitlendi = true;
  try {
    const kayit = await navigator.serviceWorker.getRegistration();
    const abonelik = await kayit?.pushManager?.getSubscription();
    if (abonelik) await aboneligiKaydet(veriAl(abonelik));
  } catch {
    // Bir sonraki açılışta yeniden denenir.
    esitlendi = false;
  }
}
