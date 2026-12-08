"use server";

import { refresh } from "next/cache";
import { oturumAl, type Oturum } from "@/lib/auth/oturum";
import { yorumBildir } from "@/lib/bildirim/olaylar";
import { tr } from "@/lib/i18n/tr";
import { uuidGecerli } from "@/lib/plan/gorev";
import { createClient } from "@/lib/supabase/server";
import { gorevYorumlari } from "./veri";
import { yorumOku, type Yorum } from "./yorum";

/*
 * Görev yorumları: koç ve öğrenci ortak. Hepsi kullanıcının kendi oturumuyla (RLS altında) çalışır.
 * Kim hangi göreve yazabilir, kim neyi silebilir ve okundu işaretini kim koyabilir veritabanında denetlenir.
 */

async function yazisanOturum(): Promise<Oturum | null> {
  const oturum = await oturumAl();
  return oturum && (oturum.rol === "coach" || oturum.rol === "student") ? oturum : null;
}

/**
 * Görevin yorumlarını döndürür ve karşı tarafın okunmamış yorumlarını okundu işaretler
 * (public.mark_comments_read: yalnızca alıcı, yalnızca görebildiği görevde).
 * Sayfa açılınca değil, yorum bölümü ekrana gelince çağrılır (önceden yükleme okundu saymasın).
 */
export async function yorumlariAc(gorevId: string): Promise<{ yorumlar?: Yorum[]; hata?: string }> {
  const oturum = await yazisanOturum();
  if (!oturum || !uuidGecerli(gorevId)) return { hata: tr.yorum.hatalar.gorev };

  const supabase = await createClient();
  const { data: okunan, error } = await supabase.rpc("mark_comments_read", { p_task: gorevId });
  if (error) {
    if (error.code === "P0002") return { hata: tr.yorum.hatalar.gorev };
    console.error("[yorum] okundu işareti başarısız", error.code, error.message);
  }

  try {
    const yorumlar = await gorevYorumlari(gorevId, oturum.id);
    // Sayaçlar (kart, panel, menü) güncellensin.
    if (okunan) refresh();
    return { yorumlar };
  } catch (e) {
    console.error("[yorum] okunamadı", e);
    return { hata: tr.ortak.beklenmeyenHata };
  }
}

/** Yeni yorum. Yazar her zaman giriş yapan kullanıcıdır (veritabanında varsayılan ve politika). */
export async function yorumYaz(gorevId: string, metin: string): Promise<{ yorumlar?: Yorum[]; hata?: string }> {
  const oturum = await yazisanOturum();
  if (!oturum || !uuidGecerli(gorevId)) return { hata: tr.yorum.hatalar.gorev };
  const okunan = yorumOku(metin);
  if ("hata" in okunan) return okunan;

  const supabase = await createClient();
  const { error } = await supabase.from("comments").insert({ task_id: gorevId, body: okunan.metin });
  if (error) {
    if (error.code === "42501") return { hata: tr.yorum.hatalar.gorev };
    if (error.code === "23514") return { hata: tr.yorum.hatalar.uzun };
    console.error("[yorum] yazılamadı", error.code, error.message);
    return { hata: tr.ortak.beklenmeyenHata };
  }

  // Karşı tarafa bildirim (yanıttan sonra; koç → öğrenci, öğrenci → koç).
  yorumBildir(gorevId, oturum);
  refresh();
  return { yorumlar: await gorevYorumlari(gorevId, oturum.id) };
}

/** Kendi yorumunu siler; karşı taraf okuduysa silinmez (RLS: 0 satır). */
export async function yorumSil(gorevId: string, yorumId: string): Promise<{ yorumlar?: Yorum[]; hata?: string }> {
  const oturum = await yazisanOturum();
  if (!oturum || !uuidGecerli(gorevId) || !uuidGecerli(yorumId)) return { hata: tr.yorum.hatalar.gorev };

  const supabase = await createClient();
  const { data, error } = await supabase.from("comments").delete().eq("id", yorumId).select("id");
  if (error) {
    console.error("[yorum] silinemedi", error.code, error.message);
    return { hata: tr.ortak.beklenmeyenHata };
  }

  refresh();
  const yorumlar = await gorevYorumlari(gorevId, oturum.id);
  return data.length ? { yorumlar } : { yorumlar, hata: tr.yorum.hatalar.silinemez };
}
