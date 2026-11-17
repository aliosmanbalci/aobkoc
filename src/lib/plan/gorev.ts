/**
 * Haftalık plan görevleri: ekranda kullanılan tip, ders adları ve form doğrulaması.
 * Hem sunucu (Server Action) hem tarayıcı tarafında kullanılır.
 */
import { tr } from "@/lib/i18n/tr";
import type { Enums, Tables } from "@/lib/supabase/database.types";
import { tarihGecerli, type Tarih } from "@/lib/tarih/hafta";

export type Sinav = Enums<"exam_type">;
export type GorevTuru = Enums<"task_type">;

export const SINAVLAR = Object.keys(tr.dersler) as Sinav[];
export const GOREV_TURLERI = Object.keys(tr.secenekler.gorevTuru) as GorevTuru[];

export type Gorev = Pick<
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
  teslimVar: boolean;
  /** "Tekrar et" kopyasıysa ilk görevin kimliği (planda "Tekrar görevi" etiketi). */
  repeated_from?: string | null;
};

/** Görev formundan gelen, doğrulanmış değerler. */
export type GorevGirdisi = Pick<
  Gorev,
  | "exam"
  | "subject"
  | "topic"
  | "type"
  | "target_questions"
  | "target_minutes"
  | "resource"
  | "description"
  | "photo_required"
> & { date: Tarih };

export const SINIR = { ders: 100, konu: 200, aciklama: 1000, kaynak: 200, hedef: 100_000, not: 4000 };

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export const uuidGecerli = (d: unknown): d is string => typeof d === "string" && UUID.test(d);

/** Dersin ekrandaki adı. Listede olmayan değer olduğu gibi gösterilir. */
export function dersAdi(subject: string, exam?: Sinav | null): string {
  if (exam && subject in tr.dersler[exam]) {
    return tr.dersler[exam][subject as keyof (typeof tr.dersler)[typeof exam]];
  }
  for (const s of SINAVLAR) {
    if (subject in tr.dersler[s]) return tr.dersler[s][subject as keyof (typeof tr.dersler)[typeof s]];
  }
  return subject;
}

/** "TYT · Matematik" */
export function dersEtiketi(g: Pick<Gorev, "exam" | "subject">): string {
  const ad = dersAdi(g.subject, g.exam);
  return g.exam ? `${tr.secenekler.sinav[g.exam]} · ${ad}` : ad;
}

/** Formdaki ders seçiminin değeri: "TYT:matematik" (sınavsız: ":Rehberlik"). */
export const dersDegeri = (exam: Sinav | null, subject: string) => `${exam ?? ""}:${subject}`;

export function dersDegeriCoz(deger: string): { exam: Sinav | null; subject: string } | null {
  const i = deger.indexOf(":");
  if (i < 0) return null;
  const exam = deger.slice(0, i);
  const subject = deger.slice(i + 1).trim();
  if (!subject) return null;
  if (exam === "") return { exam: null, subject };
  if (!(SINAVLAR as string[]).includes(exam)) return null;
  return { exam: exam as Sinav, subject };
}

type Okunan = { girdi: GorevGirdisi; hata: null } | { girdi: null; hata: string };

function sayi(deger: FormDataEntryValue | null): number | null | undefined {
  const s = typeof deger === "string" ? deger.trim() : "";
  if (s === "") return null;
  const n = Number(s);
  if (!Number.isInteger(n) || n < 0 || n > SINIR.hedef) return undefined;
  return n;
}

function metin(formData: FormData, ad: string): string {
  const d = formData.get(ad);
  return typeof d === "string" ? d.trim() : "";
}

/** Görev formunu okur ve doğrular. Yalnızca ders ve açıklama zorunludur. */
export function gorevFormuOku(formData: FormData): Okunan {
  const ders = dersDegeriCoz(metin(formData, "ders"));
  if (!ders) return { girdi: null, hata: tr.plan.hatalar.ders };

  const description = metin(formData, "aciklama");
  if (!description) return { girdi: null, hata: tr.plan.hatalar.aciklama };

  const date = metin(formData, "tarih");
  if (!tarihGecerli(date)) return { girdi: null, hata: tr.plan.hatalar.gun };

  const turDegeri = metin(formData, "tur");
  const type = (GOREV_TURLERI as string[]).includes(turDegeri) ? (turDegeri as GorevTuru) : "diger";

  const target_questions = sayi(formData.get("hedefSoru"));
  const target_minutes = sayi(formData.get("hedefDakika"));
  if (target_questions === undefined || target_minutes === undefined) return { girdi: null, hata: tr.plan.hatalar.sayi };

  const topic = metin(formData, "konu");
  const resource = metin(formData, "kaynak");
  if (
    ders.subject.length > SINIR.ders ||
    topic.length > SINIR.konu ||
    description.length > SINIR.aciklama ||
    resource.length > SINIR.kaynak
  ) {
    return { girdi: null, hata: tr.plan.hatalar.uzun };
  }

  return {
    hata: null,
    girdi: {
      date,
      exam: ders.exam,
      subject: ders.subject,
      topic: topic || null,
      type,
      target_questions,
      target_minutes,
      resource: resource || null,
      description,
      photo_required: formData.get("fotograf") === "on",
    },
  };
}

/** Günün görevleri ekrandaki sırayla. */
export function siraliGorevler<T extends Pick<Gorev, "id" | "date" | "sort_order">>(gorevler: T[]): T[] {
  return [...gorevler].sort((a, b) =>
    a.date === b.date ? a.sort_order - b.sort_order || a.id.localeCompare(b.id) : a.date < b.date ? -1 : 1,
  );
}

/**
 * Koç görevi silebilir mi? Öğrenci görevi işaretlediyse (durum "bekliyor" değil) veya teslim girdiyse silinmez.
 * Veritabanındaki guard_week_unpublish ile aynı mantık; asıl denetim gorevSil Server Action'ındadır.
 */
export function silinebilir(g: Pick<Gorev, "status" | "teslimVar">): boolean {
  return g.status === "bekliyor" && !g.teslimVar;
}
