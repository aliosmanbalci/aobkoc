import { tr } from "@/lib/i18n/tr";
import type { Tarih } from "@/lib/tarih/hafta";

/*
 * Bildirim içeriği: hangi olay → hangi kısa metin ve hangi sayfa.
 * Kilit ekranında görünür; bu yüzden yalnızca sabit kısa cümleler kullanılır. Yorum metni, görev açıklaması,
 * not ve sayılar olaya HİÇ verilmez (tipte yoktur), dolayısıyla bildirime giremez.
 * Tek istisna: koça giden "<Öğrenci adı> bir yorum yazdı" (koçun kendi cihazı).
 */

export type BildirimOlayi =
  /** Öğrenciye: koç haftayı yayınladı. */
  | { tur: "haftaYayinlandi"; haftaBasi: Tarih }
  /** Öğrenciye: koç bir görevine yorum yazdı. */
  | { tur: "kocYorumu"; gorevId: string; gun: Tarih }
  /** Öğrenciye: koç bir görev için "Tekrar et" dedi (gun: kopyanın günü, yoksa görevin günü). */
  | { tur: "tekrarIstendi"; gorevId: string; gun: Tarih }
  /** Koça: öğrenci bir göreve yorum yazdı. */
  | { tur: "ogrenciYorumu"; gorevId: string; ogrenciAdi: string | null };

/** Service worker'a (public/sw.js) giden içerik. Aynı etiketli yeni bildirim eskisinin yerine geçer. */
export type BildirimIcerigi = { baslik: string; govde: string; adres: string; etiket: string };

/** Kilit ekranında adın uzunluğu sınırlanır. */
export const AD_SINIRI = 40;

function kisaAd(ad: string | null): string {
  const temiz = (ad ?? "").replace(/\s+/g, " ").trim();
  if (!temiz) return tr.bildirim.icerik.adsizOgrenci;
  return temiz.length > AD_SINIRI ? `${temiz.slice(0, AD_SINIRI - 1)}…` : temiz;
}

export function bildirimIcerigi(olay: BildirimOlayi): BildirimIcerigi {
  const t = tr.bildirim.icerik;
  const baslik = tr.uygulama.ad;
  switch (olay.tur) {
    case "haftaYayinlandi":
      return { baslik, govde: t.haftaYayinlandi, adres: `/hafta?hafta=${olay.haftaBasi}`, etiket: `hafta:${olay.haftaBasi}` };
    case "kocYorumu":
      return { baslik, govde: t.kocYorumu, adres: `/gun/${olay.gun}`, etiket: `yorum:${olay.gorevId}` };
    case "tekrarIstendi":
      return { baslik, govde: t.tekrarIstendi, adres: `/gun/${olay.gun}`, etiket: `tekrar:${olay.gorevId}` };
    case "ogrenciYorumu":
      return {
        baslik,
        govde: t.ogrenciYorumu(kisaAd(olay.ogrenciAdi)),
        adres: `/koc/inceleme/${olay.gorevId}`,
        etiket: `yorum:${olay.gorevId}`,
      };
  }
}

/** Aynı olayın iki kez bildirilmemesi için anahtarlar (public.notification_events.event_key). */
export const olayAnahtari = {
  /** Bir hafta için ömür boyu tek bildirim: taslağa alınıp yeniden yayınlanırsa ikinci bildirim gitmez. */
  haftaYayini: (haftaId: string) => `hafta_yayini:${haftaId}`,
  /** Öğrenci arada görevi değiştirmediyse geri alıp yeniden "Tekrar et" demek ikinci bildirim göndermez. */
  tekrar: (gorevId: string, ogrenciIslemi: string | null) => `tekrar:${gorevId}:${ogrenciIslemi ?? "-"}`,
};
