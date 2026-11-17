import "server-only";
/**
 * Öğrenci ekranlarının veri okuması. Hepsi öğrencinin kendi oturumuyla (RLS altında) çalışır:
 * öğrenci yalnızca yayınlanmış haftalarının görevlerini ve hedeflerini görür.
 * Koçun özel notu (week_coach_notes) burada hiçbir koşulda sorgulanmaz.
 */
import type { OgrenciGorevi } from "@/lib/plan/durum";
import { dersEtiketi, siraliGorevler } from "@/lib/plan/gorev";
import { createClient } from "@/lib/supabase/server";
import { gunEkle, haftaGunuGecerli, type HaftaGunu, type Tarih } from "@/lib/tarih/hafta";

const GOREV_ALANLARI =
  "id, date, exam, subject, topic, type, target_questions, target_minutes, resource, description, photo_required, sort_order, status, review_status, repeated_from, submissions(solved, correct, wrong, blank, minutes, note, net, reason_if_failed, submission_photos(count)), yorumlar:comments(count), okunmamis:comments(count)";

/** [ilk, son] aralığındaki (ikisi de dahil) görevler, ekrandaki sırayla. */
export async function gorevleriAl(ogrenciId: string, ilk: Tarih, son: Tarih): Promise<OgrenciGorevi[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tasks")
    .select(GOREV_ALANLARI)
    .eq("student_id", ogrenciId)
    .gte("date", ilk)
    .lte("date", son)
    .is("okunmamis.read_at", null)
    .neq("okunmamis.author_id", ogrenciId);
  if (error) throw new Error(`Görevler okunamadı: ${error.code} ${error.message}`);

  // "Tekrar et" kopyalarının ilk görevlerinin tarihleri (ilk görev de öğrencinindir; RLS altında okunur).
  const ilkIdler = [...new Set(data.map((g) => g.repeated_from).filter((x): x is string => !!x))];
  const ilkTarihler = new Map<string, Tarih>();
  if (ilkIdler.length) {
    const { data: ilkler } = await supabase.from("tasks").select("id, date").in("id", ilkIdler);
    for (const t of ilkler ?? []) ilkTarihler.set(t.id, t.date);
  }

  return siraliGorevler(
    data.map(({ submissions: s, yorumlar, okunmamis, ...g }) => ({
      ...g,
      ilkTarih: g.repeated_from ? (ilkTarihler.get(g.repeated_from) ?? null) : null,
      yorumSayisi: yorumlar[0]?.count ?? 0,
      okunmamisYorum: okunmamis[0]?.count ?? 0,
      neden: s?.reason_if_failed ?? null,
      teslim: s
        ? {
            solved: s.solved,
            correct: s.correct,
            wrong: s.wrong,
            blank: s.blank,
            minutes: s.minutes,
            note: s.note,
            net: s.net,
            fotografSayisi: s.submission_photos[0]?.count ?? 0,
          }
        : null,
    })),
  );
}

/** Öğrencinin hafta başlangıç günü (profiles.week_start_day). */
export async function haftaBaslangicGunu(ogrenciId: string): Promise<HaftaGunu> {
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("week_start_day").eq("id", ogrenciId).maybeSingle();
  return haftaGunuGecerli(data?.week_start_day) ? data.week_start_day : 1;
}

/** Öğrencinin YKS tarihi (koç girer; profiles.exam_date). Girilmemişse null. */
export async function sinavTarihi(ogrenciId: string): Promise<Tarih | null> {
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("exam_date").eq("id", ogrenciId).maybeSingle();
  return data?.exam_date ?? null;
}

/**
 * `basi`'nda başlayan 7 günle kesişen yayınlanmış haftaların hedefleri.
 * Koç hafta başlangıç gününü sonradan değiştirdiyse birden fazla hafta kesişebilir.
 */
export async function haftaHedefleri(ogrenciId: string, basi: Tarih): Promise<string[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("weeks")
    .select("start_date, goals")
    .eq("student_id", ogrenciId)
    .eq("status", "published")
    .gte("start_date", gunEkle(basi, -6))
    .lte("start_date", gunEkle(basi, 6))
    .order("start_date");
  if (error) throw new Error(`Hedefler okunamadı: ${error.code} ${error.message}`);

  return data.map((h) => h.goals?.trim() ?? "").filter(Boolean);
}

/**
 * Koçun yazdığı, öğrencinin okumadığı yorumlar, görev başına ("Bugün" ekranındaki bant).
 * Yalnızca yayınlanmış haftalardaki görevler görünür (RLS); kilitli eski görevler de dahildir.
 */
export async function okunmamisYorumlar(
  ogrenciId: string,
): Promise<{ gorevId: string; tarih: Tarih; ders: string; sayi: number }[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("comments")
    .select("task_id, tasks!inner(date, exam, subject)")
    .is("read_at", null)
    .neq("author_id", ogrenciId)
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(`Yorumlar okunamadı: ${error.code} ${error.message}`);

  const gorevler = new Map<string, { gorevId: string; tarih: Tarih; ders: string; sayi: number }>();
  for (const y of data) {
    const g = gorevler.get(y.task_id);
    if (g) g.sayi += 1;
    else gorevler.set(y.task_id, { gorevId: y.task_id, tarih: y.tasks.date, ders: dersEtiketi(y.tasks), sayi: 1 });
  }
  return [...gorevler.values()];
}

/** Görevin fotoğrafları (koç ve öğrenci ortak; RLS ikisine de yalnızca kendi görevini gösterir). */
export { gorevFotograflari } from "@/lib/teslim/fotograf-veri";
