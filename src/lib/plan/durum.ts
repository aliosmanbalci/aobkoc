/**
 * Öğrencinin görev durumları: ekrandaki tip, ilerleme, günün özeti ve veritabanı hata kodlarının Türkçe karşılığı.
 * Hem sunucu hem tarayıcı tarafında kullanılır.
 */
import { tr } from "@/lib/i18n/tr";
import type { Enums, Tables } from "@/lib/supabase/database.types";
import { gunFarki, type Tarih } from "@/lib/tarih/hafta";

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
> & { neden: string | null };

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
  const gecmis = gunFarki(tarih, bugunT) > 0;
  if (durumlar.includes("yapilamadi") || (gecmis && durumlar.includes("bekliyor"))) return "geride";
  if (gecmis) return "kismen";
  return durumlar.some((d) => d !== "bekliyor") ? "devam" : "bekliyor";
}

/** set_task_status hata kodunun Türkçe mesajı; beklenmeyen kodlar için null. */
export function durumHatasi(kod: string | undefined): string | null {
  switch (kod) {
    case "42501":
      return tr.ogrenci.hatalar.kilitli;
    case "YK003":
      return tr.ogrenci.hatalar.fotograf;
    case "YK004":
      return tr.ogrenci.hatalar.neden;
    case "22001":
      return tr.ogrenci.hatalar.uzun;
    case "P0002":
      return tr.ogrenci.hatalar.gorevBulunamadi;
    default:
      return null;
  }
}
