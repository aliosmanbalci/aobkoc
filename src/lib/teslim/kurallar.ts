/**
 * Teslim ayrıntıları (çözülen, doğru, yanlış, boş, süre, not): doğrulama, net, hangi alanların gösterileceği.
 * Kurallar veritabanındakiyle aynıdır (submissions CHECK kısıtları ve set_task_status); buradakiler erken uyarıdır.
 * Hem sunucu hem tarayıcı tarafında kullanılır.
 */
import { tr } from "@/lib/i18n/tr";
import type { GorevTuru } from "@/lib/plan/gorev";

export const SORU_SINIRI = 1000;
export const SURE_SINIRI = 1440;
export const NOT_SINIRI = 1000;
export const FOTOGRAF_SINIRI = 10;

/** Formun gösterdiği sayı alanları (veritabanı sütun adlarıyla). */
export const SORU_ALANLARI = ["solved", "correct", "wrong", "blank"] as const;
export type SoruAlani = (typeof SORU_ALANLARI)[number];

export type TeslimAyrintisi = {
  solved: number | null;
  correct: number | null;
  wrong: number | null;
  blank: number | null;
  minutes: number | null;
  note: string | null;
};

/** Öğrenci ekranındaki teslim özeti. */
export type OgrenciTeslimi = TeslimAyrintisi & { net: number | null; fotografSayisi: number };

/** Formdaki ham değerler (input'lar metin döndürür). */
export type AyrintiFormu = Record<SoruAlani | "minutes" | "note", string>;

export const BOS_AYRINTI: TeslimAyrintisi = {
  solved: null,
  correct: null,
  wrong: null,
  blank: null,
  minutes: null,
  note: null,
};

/** Bu türlerde soru alanları baştan açık gelir; diğerlerinde "+ Soru sayısı ekle" ile açılır. */
const SORU_TURLERI: readonly GorevTuru[] = ["soru_cozumu", "deneme", "paragraf_okuma"];

export function soruAlanlariAcik(
  gorev: { type: GorevTuru; target_questions: number | null },
  teslim?: Pick<TeslimAyrintisi, SoruAlani> | null,
): boolean {
  return (
    SORU_TURLERI.includes(gorev.type) ||
    gorev.target_questions != null ||
    SORU_ALANLARI.some((a) => teslim?.[a] != null)
  );
}

/** Net = doğru − yanlış / 4 (veritabanındaki üretilmiş sütunla aynı). İkisi de boşsa null. */
export function netHesapla(dogru: number | null, yanlis: number | null): number | null {
  if (dogru == null && yanlis == null) return null;
  return (dogru ?? 0) - (yanlis ?? 0) / 4;
}

const sayiBicimi = new Intl.NumberFormat("tr-TR", { maximumFractionDigits: 2 });
/** 27.5 → "27,5" */
export const sayiYaz = (n: number) => sayiBicimi.format(n);

/** Ayrıntı kurallara uyuyor mu? Uymuyorsa Türkçe hata mesajı. */
export function ayrintiHatasi(d: TeslimAyrintisi): string | null {
  const { solved, correct, wrong, blank, minutes, note } = d;
  for (const n of [solved, correct, wrong, blank, minutes]) {
    if (n != null && (!Number.isInteger(n) || n < 0)) return tr.ogrenci.hatalar.sayi;
  }
  if ((solved ?? 0) > SORU_SINIRI) return tr.ogrenci.hatalar.cokSoru;
  if ((minutes ?? 0) > SURE_SINIRI) return tr.ogrenci.hatalar.cokSure;
  const toplam = (correct ?? 0) + (wrong ?? 0) + (blank ?? 0);
  const dybVar = correct != null || wrong != null || blank != null;
  if ((solved == null && dybVar) || toplam > (solved ?? 0)) return tr.ogrenci.hatalar.tutarsiz;
  if (note != null && note.length > NOT_SINIRI) return tr.ogrenci.hatalar.uzunNot;
  return null;
}

/** Dışarıdan (Server Action'a) gelen değerin biçimi doğru mu? */
export function ayrintiBicimi(x: unknown): x is TeslimAyrintisi {
  if (typeof x !== "object" || x === null) return false;
  const o = x as Record<string, unknown>;
  const sayi = (v: unknown) => v === null || typeof v === "number";
  return (
    sayi(o.solved) &&
    sayi(o.correct) &&
    sayi(o.wrong) &&
    sayi(o.blank) &&
    sayi(o.minutes) &&
    (o.note === null || typeof o.note === "string")
  );
}

function sayiOku(s: string): number | null | undefined {
  const t = s.trim();
  if (!t) return null;
  if (!/^\d+$/.test(t)) return undefined;
  return Number(t);
}

/**
 * Formu okur. Soru alanları kapalıysa yazılmaz (boş gider).
 * Çözülen boş bırakılıp D/Y/B girildiyse çözülen = D + Y + B olur.
 */
export function formuOku(form: AyrintiFormu, soruAcik: boolean): { deger: TeslimAyrintisi } | { hata: string } {
  const sayilar = {} as Record<SoruAlani | "minutes", number | null>;
  for (const a of [...SORU_ALANLARI, "minutes"] as const) {
    const n = sayiOku(form[a]);
    if (n === undefined) return { hata: tr.ogrenci.hatalar.sayi };
    sayilar[a] = soruAcik || a === "minutes" ? n : null;
  }
  const { correct, wrong, blank } = sayilar;
  if (sayilar.solved == null && (correct != null || wrong != null || blank != null)) {
    sayilar.solved = (correct ?? 0) + (wrong ?? 0) + (blank ?? 0);
  }
  const deger: TeslimAyrintisi = { ...sayilar, note: form.note.trim() || null };
  const hata = ayrintiHatasi(deger);
  return hata ? { hata } : { deger };
}

/** Kayıtlı teslimden form değerleri. */
export function formDegerleri(t: TeslimAyrintisi | null | undefined): AyrintiFormu {
  const s = (n: number | null | undefined) => (n == null ? "" : String(n));
  return {
    solved: s(t?.solved),
    correct: s(t?.correct),
    wrong: s(t?.wrong),
    blank: s(t?.blank),
    minutes: s(t?.minutes),
    note: t?.note ?? "",
  };
}

/** Formdaki değerlerle canlı net ("" → null). */
export function formNeti(form: AyrintiFormu): number | null {
  const d = sayiOku(form.correct);
  const y = sayiOku(form.wrong);
  if (d === undefined || y === undefined) return null;
  return netHesapla(d, y);
}

/** Kartta gösterilen kısa özet: "45 soru", "Net 32,5", "60 dk". */
export function ozetParcalari(t: OgrenciTeslimi | null): string[] {
  if (!t) return [];
  const p: string[] = [];
  if (t.solved != null) p.push(tr.plan.soru(t.solved));
  if (t.net != null) p.push(tr.ogrenci.teslim.netKisa(sayiYaz(t.net)));
  if (t.minutes != null) p.push(tr.plan.dakika(t.minutes));
  return p;
}

/**
 * Teslim satırında öğrencinin girdiği hiçbir şey yok mu (veritabanındaki private.is_empty_submission ile aynı)?
 * Boş satır (ör. yarım kalan fotoğraf yüklemesinden) "öğrenci işlem yaptı" sayılmaz.
 */
export function teslimBosMu(
  s: Partial<TeslimAyrintisi> & { reason_if_failed?: string | null; fotografSayisi?: number },
): boolean {
  const metin = (v: string | null | undefined) => (v ?? "").trim() !== "";
  return (
    s.solved == null &&
    s.correct == null &&
    s.wrong == null &&
    s.blank == null &&
    s.minutes == null &&
    !metin(s.note) &&
    !metin(s.reason_if_failed) &&
    !s.fotografSayisi
  );
}

/** Veritabanından `submissions(solved, correct, wrong, blank, minutes, note, reason_if_failed, submission_photos(count))` ile okunan teslim. */
export type TeslimDolulugu = Partial<TeslimAyrintisi> & {
  reason_if_failed?: string | null;
  submission_photos?: { count: number }[];
};

/** Öğrenci bu görevde teslim girdi mi (boş satır sayılmaz)? Koçun görevi silebilmesi buna bakar. */
export function teslimVarMi(s: TeslimDolulugu | null | undefined): boolean {
  if (!s) return false;
  return !teslimBosMu({ ...s, fotografSayisi: s.submission_photos?.[0]?.count ?? 0 });
}
