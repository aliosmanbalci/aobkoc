import "server-only";
/**
 * Öğrenci ekranlarının veri okuması. Hepsi öğrencinin kendi oturumuyla (RLS altında) çalışır:
 * öğrenci yalnızca yayınlanmış haftalarının görevlerini ve hedeflerini görür.
 * Koçun özel notu (week_coach_notes) burada hiçbir koşulda sorgulanmaz.
 */
import type { OgrenciGorevi } from "@/lib/plan/durum";
import { siraliGorevler } from "@/lib/plan/gorev";
import { createClient } from "@/lib/supabase/server";
import { gunEkle, haftaGunuGecerli, type HaftaGunu, type Tarih } from "@/lib/tarih/hafta";

const GOREV_ALANLARI =
  "id, date, exam, subject, topic, type, target_questions, target_minutes, resource, description, photo_required, sort_order, status, review_status, submissions(reason_if_failed)";

/** [ilk, son] aralığındaki (ikisi de dahil) görevler, ekrandaki sırayla. */
export async function gorevleriAl(ogrenciId: string, ilk: Tarih, son: Tarih): Promise<OgrenciGorevi[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("tasks")
    .select(GOREV_ALANLARI)
    .eq("student_id", ogrenciId)
    .gte("date", ilk)
    .lte("date", son);
  if (error) throw new Error(`Görevler okunamadı: ${error.code} ${error.message}`);

  return siraliGorevler(
    data.map(({ submissions, ...g }) => ({ ...g, neden: submissions?.reason_if_failed ?? null })),
  );
}

/** Öğrencinin hafta başlangıç günü (profiles.week_start_day). */
export async function haftaBaslangicGunu(ogrenciId: string): Promise<HaftaGunu> {
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("week_start_day").eq("id", ogrenciId).maybeSingle();
  return haftaGunuGecerli(data?.week_start_day) ? data.week_start_day : 1;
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
