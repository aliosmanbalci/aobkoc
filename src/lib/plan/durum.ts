/**
 * Öğrencinin görev durumları: ekrandaki tip, ilerleme, günün özeti ve veritabanı hata kodlarının Türkçe karşılığı.
 * Hem sunucu hem tarayıcı tarafında kullanılır.
 */
import { tr } from "@/lib/i18n/tr";
import type { Enums, Tables } from "@/lib/supabase/database.types";
import type { OgrenciTeslimi } from "@/lib/teslim/kurallar";
import { gunEkle, gunFarki, type Tarih } from "@/lib/tarih/hafta";

export type GorevDurumu = Enums<"task_status">;

export const GOREV_DURUMLARI = Object.keys(tr.secenekler.gorevDurumu) as GorevDurumu[];

/** Öğrencinin işaretleyebildiği durumlar (düğme sırasıyla). Bekliyor, seçili düğmeye tekrar dokunarak gelir. */
export const ISARETLER = ["tamamlandi", "kismen", "yapilamadi"] as const satisfies readonly GorevDurumu[];

/** "Yapılamadı" nedeninin en fazla uzunluğu (veritabanındaki set_task_status ile aynı). */
export const NEDEN_SINIRI = 500;

export type OgrenciGorevi = Pick<
  Tables<"tasks">,
  | "id"
  | "date"
  | "exam"
  | "subject"
  | "topic"
  | "type"
  | "target_questions"
  | "target_minutes"
  | "resource"
  | "description"
  | "photo_required"
  | "sort_order"
  | "status"
  | "review_status"
> & {
  neden: string | null;
  /** Sayılar, süre, not ve fotoğraf sayısı; teslim satırı yoksa null. */
  teslim: OgrenciTeslimi | null;
  /** "Tekrar et" kopyasıysa ilk görevin tarihi */
  ilkTarih: Tarih | null;
  yorumSayisi: number;
  /** Koçun yazdığı, öğrencinin henüz okumadığı yorumlar */
  okunmamisYorum: number;
};

export const durumGecerli = (d: unknown): d is GorevDurumu =>
  typeof d === "string" && (GOREV_DURUMLARI as string[]).includes(d);

/** Tamamlanan görev sayısı ve oranı (0–100). */
export function ilerleme(gorevler: Pick<OgrenciGorevi, "status">[]) {
  const toplam = gorevler.length;
  const tamamlanan = gorevler.filter((g) => g.status === "tamamlandi").length;
  return { tamamlanan, toplam, yuzde: toplam ? Math.round((tamamlanan / toplam) * 100) : 0 };
}

/**
 * Hafta ekranında bir günün özeti:
 *   bos       görev yok (gri)
 *   tamam     hepsi tamamlandı (yeşil)
 *   geride    yapılamadı var, ya da geçmiş gün ve bekleyen var (kırmızı)
 *   kismen    geçmiş gün; hepsi tamamlandı/kısmen ama hepsi tamamlanmadı (sarı)
 *   devam     bugün veya ileride; en az biri işaretlendi (sarı)
 *   bekliyor  hiçbiri işaretlenmedi (gri)
 */
export type GunDurumu = keyof typeof tr.ogrenci.gunDurumu;

export function gunDurumu(durumlar: GorevDurumu[], tarih: Tarih, bugunT: Tarih): GunDurumu {
  if (durumlar.length === 0) return "bos";
  if (durumlar.every((d) => d === "tamamlandi")) return "tamam";
  if (durumlar.some((d) => gorevGeride(d, tarih, bugunT))) return "geride";
  if (gunFarki(tarih, bugunT) > 0) return "kismen";
  return durumlar.some((d) => d !== "bekliyor") ? "devam" : "bekliyor";
}

/**
 * Görev geride mi: "Yapılamadı", ya da günü geçmiş ve hâlâ "Bekliyor".
 * Öğrencinin Hafta ekranındaki "Geride" günü (gunDurumu) ve koç panelindeki "geride görev" sayısı bunu kullanır.
 */
export function gorevGeride(durum: GorevDurumu, tarih: Tarih, bugunT: Tarih): boolean {
  return durum === "yapilamadi" || (durum === "bekliyor" && gunFarki(tarih, bugunT) > 0);
}

/** "Geride kalanlar" listesinin baktığı gün sayısı: dün ve önceki gün (bugün sayılmaz, gün henüz bitmedi). */
export const GERIDE_GUN_SAYISI = 2;

/** Görevin puanı: Tamamlandı 1, Kısmen ½, diğerleri 0. */
export function gorevPuani(durum: GorevDurumu): number {
  return durum === "tamamlandi" ? 1 : durum === "kismen" ? 0.5 : 0;
}

/**
 * Koç panelindeki "Geride kalanlar" kuralı (proje dokümanı): son 2 günde (dün ve önceki gün) görevlerinin
 * yarısından azını yapan öğrenci. Tamamlandı 1, Kısmen ½ sayılır. Bu iki günde görevi olmayan öğrenci geride değildir.
 * `gorevler` yalnızca öğrencinin gördüğü (yayınlanmış) görevler olmalıdır.
 */
export function sonGunlerOzeti(
  gorevler: { date: Tarih; status: GorevDurumu }[],
  bugunT: Tarih,
): { geride: boolean; puan: number; toplam: number } {
  const ilk = gunEkle(bugunT, -GERIDE_GUN_SAYISI);
  const son = gunEkle(bugunT, -1);
  const ilgili = gorevler.filter((g) => g.date >= ilk && g.date <= son);
  const puan = ilgili.reduce((t, g) => t + gorevPuani(g.status), 0);
  return { geride: ilgili.length > 0 && puan * 2 < ilgili.length, puan, toplam: ilgili.length };
}

/**
 * Öğrencinin çağırdığı veritabanı fonksiyonlarının (set_task_status, open_submission, delete_submission_photo)
 * ve fotoğraf kaydının hata kodlarının Türkçe mesajı; beklenmeyen kodlar için null.
 */
export function durumHatasi(kod: string | undefined): string | null {
  switch (kod) {
    case "42501":
      return tr.ogrenci.hatalar.kilitli;
    case "YK003":
      return tr.ogrenci.hatalar.fotograf;
    case "YK004":
      return tr.ogrenci.hatalar.neden;
    case "YK005":
      return tr.ogrenci.hatalar.sonFotograf;
    case "YK006":
      return tr.ogrenci.hatalar.tutarsiz;
    case "22001":
      return tr.ogrenci.hatalar.uzun;
    case "22003":
    case "22023":
      return tr.ogrenci.hatalar.sayi;
    case "23514":
      return tr.ogrenci.hatalar.fotografSiniri;
    case "P0002":
      return tr.ogrenci.hatalar.gorevBulunamadi;
    default:
      return null;
  }
}

/** Koçun incelemesindeki (review_task) ve yorumlardaki veritabanı hata kodlarının Türkçe mesajı; beklenmeyen kod için null. */
export function incelemeHatasi(kod: string | undefined): string | null {
  const h = tr.inceleme.hatalar;
  switch (kod) {
    case "YK007":
      return h.degisti;
    case "YK008":
      return h.isaretlenmedi;
    case "YK009":
      return h.kopyaGunu;
    case "YK010":
      return h.zatenKopya;
    case "YK012":
      return h.cakisma;
    case "22001":
    case "23514":
      return h.uzun;
    case "P0002":
    case "42501":
      return h.bulunamadi;
    default:
      return null;
  }
}
