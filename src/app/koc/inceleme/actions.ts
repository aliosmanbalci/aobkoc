"use server";

import { refresh } from "next/cache";
import { rolGerekli } from "@/lib/auth/oturum";
import { incelemeBildir } from "@/lib/bildirim/olaylar";
import { tr } from "@/lib/i18n/tr";
import { incelemeHatasi } from "@/lib/plan/durum";
import { uuidGecerli } from "@/lib/plan/gorev";
import type { Enums } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { tarihGecerli } from "@/lib/tarih/hafta";
import { YORUM_SINIRI } from "@/lib/yorum/yorum";

export type IncelemeSonucu = { hata?: string; tamam?: boolean };

const SONUCLAR = ["onaylandi", "tekrar_et"] as const;

/**
 * Onayla / Tekrar et / geri al (sonuc = null). Veritabanında public.review_task: koçun kendi oturumuyla,
 * RLS'ye tabi, tek çağrıda (sonuç + isteğe bağlı yorum + isteğe bağlı kopya).
 * `gorulen`: ekranda gösterilen hâlin student_activity_at değeri; öğrenci bu arada değiştirdiyse YK007.
 */
export async function incele(
  gorevId: string,
  sonuc: Enums<"review_status"> | null,
  gorulen: string | null,
  kopyaGunu: string | null,
  yorum: string,
): Promise<IncelemeSonucu> {
  await rolGerekli("coach");
  if (!uuidGecerli(gorevId)) return { hata: tr.inceleme.hatalar.bulunamadi };
  if (sonuc !== null && !SONUCLAR.includes(sonuc)) return { hata: tr.ortak.beklenmeyenHata };
  if (kopyaGunu !== null && !tarihGecerli(kopyaGunu)) return { hata: tr.inceleme.hatalar.gun };
  if (gorulen !== null && typeof gorulen !== "string") return { hata: tr.ortak.beklenmeyenHata };
  const metin = typeof yorum === "string" ? yorum.trim() : "";
  if (metin.length > YORUM_SINIRI) return { hata: tr.inceleme.hatalar.uzun };

  const supabase = await createClient();
  const { data: kopyaId, error } = await supabase.rpc("review_task", {
    p_task: gorevId,
    // Geri almada sonuç boş gönderilir (veritabanı fonksiyonu null'u kabul eder).
    p_result: sonuc as Enums<"review_status">,
    ...(gorulen ? { p_seen: gorulen } : {}),
    ...(kopyaGunu ? { p_copy_date: kopyaGunu } : {}),
    ...(metin ? { p_comment: metin } : {}),
  });

  if (error) {
    const mesaj = incelemeHatasi(error.code);
    if (!mesaj) {
      console.error("[inceleme] kaydedilemedi", error.code, error.message);
      return { hata: tr.ortak.beklenmeyenHata };
    }
    // Öğrenci değiştirdiyse veya görev artık yoksa ekran güncellensin.
    if (error.code === "YK007" || error.code === "P0002" || error.code === "YK008") refresh();
    return { hata: mesaj };
  }

  // Öğrenciye "tekrar istendi" veya "yorum yazdı" (yanıttan sonra).
  incelemeBildir(gorevId, sonuc, kopyaId ?? null, Boolean(metin));
  refresh();
  return { tamam: true };
}
