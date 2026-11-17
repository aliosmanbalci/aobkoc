"use server";

import { refresh } from "next/cache";
import { rolGerekli } from "@/lib/auth/oturum";
import { tr } from "@/lib/i18n/tr";
import { durumGecerli, durumHatasi, NEDEN_SINIRI } from "@/lib/plan/durum";
import { uuidGecerli } from "@/lib/plan/gorev";
import { createClient } from "@/lib/supabase/server";

export type Sonuc = { hata?: string };

/**
 * Öğrencinin görev durumunu kaydeder (veritabanında public.set_task_status: atomik, RLS'ye tabi).
 * 2 gün kilidi, fotoğraf zorunluluğu ve yetki veritabanında denetlenir; buradaki kontroller yalnızca erken uyarıdır.
 */
export async function durumDegistir(gorevId: string, durum: string, neden?: string): Promise<Sonuc> {
  await rolGerekli("student");
  if (!uuidGecerli(gorevId) || !durumGecerli(durum)) return { hata: tr.ogrenci.hatalar.gorevBulunamadi };

  const metin = typeof neden === "string" ? neden.trim() : "";
  if (durum === "yapilamadi") {
    if (!metin) return { hata: tr.ogrenci.hatalar.neden };
    if (metin.length > NEDEN_SINIRI) return { hata: tr.ogrenci.hatalar.uzun };
  }

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_task_status", {
    p_task: gorevId,
    p_status: durum,
    ...(durum === "yapilamadi" ? { p_reason: metin } : {}),
  });

  if (error) {
    const mesaj = durumHatasi(error.code);
    if (!mesaj) {
      console.error("[öğrenci] durum kaydı başarısız", error.code, error.message);
      return { hata: tr.ortak.beklenmeyenHata };
    }
    // Kilitlendi veya plan değişti: ekrandaki görev listesi de güncellensin.
    if (error.code === "42501" || error.code === "P0002") refresh();
    return { hata: mesaj };
  }

  refresh();
  return {};
}
