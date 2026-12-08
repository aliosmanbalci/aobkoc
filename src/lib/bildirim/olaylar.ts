import "server-only";
import type { Oturum } from "@/lib/auth/oturum";
import type { Enums } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { sonraBildir } from "./gonder";
import { bildirimIcerigi, olayAnahtari } from "./icerik";

/*
 * Server Action'ların çağırdığı olay bildirimleri. Hepsi asıl işlem BAŞARIYLA bittikten sonra çağrılır;
 * gönderim yanıttan sonra yapılır (sonraBildir → after()). Alıcı ve gün kullanıcının KENDİ oturumuyla (RLS) okunur.
 * Öğrenci, yayında olmayan (taslak) haftadaki görevi açamadığı için o görevler için öğrenciye bildirim gitmez.
 */

/** Koç haftayı yayınladı → öğrenciye. Aynı hafta için ikinci kez bildirilmez. */
export function haftaYayiniBildir(ogrenciId: string, haftaId: string, haftaBasi: string): void {
  sonraBildir(async () => ({
    alici: ogrenciId,
    icerik: bildirimIcerigi({ tur: "haftaYayinlandi", haftaBasi }),
    olayAnahtari: olayAnahtari.haftaYayini(haftaId),
  }));
}

/** Görevi ve haftasının yayında olup olmadığını okur (yazanın oturumuyla). */
async function gorevAl(gorevId: string) {
  const supabase = await createClient();
  const { data } = await supabase
    .from("tasks")
    .select("id, student_id, date, student_activity_at, weeks!inner(status)")
    .eq("id", gorevId)
    .maybeSingle();
  return data ? { ...data, yayinda: data.weeks.status === "published" } : null;
}

/** Yeni yorum: koç yazdıysa öğrenciye, öğrenci yazdıysa koçuna. */
export function yorumBildir(gorevId: string, yazan: Oturum): void {
  sonraBildir(async () => {
    const g = await gorevAl(gorevId);
    if (!g) return null;

    if (yazan.rol === "coach") {
      if (!g.yayinda) return null;
      return { alici: g.student_id, icerik: bildirimIcerigi({ tur: "kocYorumu", gorevId, gun: g.date }) };
    }

    if (yazan.rol !== "student" || g.student_id !== yazan.id) return null;
    const supabase = await createClient();
    const { data: ben } = await supabase
      .from("profiles")
      .select("full_name, coach_id, archived")
      .eq("id", yazan.id)
      .maybeSingle();
    // Arşivdeki öğrencinin yorumu koça bildirilmez (panel de onları saymaz).
    if (!ben?.coach_id || ben.archived) return null;
    return {
      alici: ben.coach_id,
      icerik: bildirimIcerigi({ tur: "ogrenciYorumu", gorevId, ogrenciAdi: ben.full_name }),
    };
  });
}

/**
 * Koçun incelemesi (public.review_task) sonrası öğrenciye:
 *  - "Tekrar et" → "Bir görevin tekrar istendi" (kopya yayındaki bir haftaya düştüyse onun günü, yoksa görevin günü).
 *    Yorum da yazıldıysa ayrıca yorum bildirimi gitmez. Geri alıp yeniden "Tekrar et" demek ikinci bildirim göndermez.
 *  - Diğer sonuçlarda yalnızca yorum yazıldıysa → "Koçun bir görevine yorum yazdı".
 */
export function incelemeBildir(
  gorevId: string,
  sonuc: Enums<"review_status"> | null,
  kopyaId: string | null,
  yorumVar: boolean,
): void {
  if (sonuc !== "tekrar_et" && !yorumVar) return;
  sonraBildir(async () => {
    const g = await gorevAl(gorevId);
    if (!g || !g.yayinda) return null;

    if (sonuc === "tekrar_et") {
      let gun = g.date;
      if (kopyaId) {
        const kopya = await gorevAl(kopyaId);
        if (kopya?.yayinda) gun = kopya.date;
      }
      return {
        alici: g.student_id,
        icerik: bildirimIcerigi({ tur: "tekrarIstendi", gorevId, gun }),
        olayAnahtari: olayAnahtari.tekrar(gorevId, g.student_activity_at),
      };
    }
    return { alici: g.student_id, icerik: bildirimIcerigi({ tur: "kocYorumu", gorevId, gun: g.date }) };
  });
}
