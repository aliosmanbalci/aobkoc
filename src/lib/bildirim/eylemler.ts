"use server";

import { oturumAl } from "@/lib/auth/oturum";
import { tr } from "@/lib/i18n/tr";
import { createClient } from "@/lib/supabase/server";

/*
 * Bu cihazın bildirim aboneliği. İkisi de kullanıcının KENDİ oturumuyla (RLS altında) çalışır.
 * Kaydetme public.save_push_subscription ile: aynı cihaz başka bir hesapta kayıtlıysa şimdiki kişiye taşınır.
 */

export type AbonelikVerisi = { endpoint: string; p256dh: string; auth: string };

function gecerli(a: unknown): a is AbonelikVerisi {
  if (!a || typeof a !== "object") return false;
  const { endpoint, p256dh, auth } = a as Record<string, unknown>;
  return (
    typeof endpoint === "string" &&
    endpoint.startsWith("https://") &&
    endpoint.length <= 1000 &&
    typeof p256dh === "string" &&
    p256dh.length > 0 &&
    p256dh.length <= 200 &&
    typeof auth === "string" &&
    auth.length > 0 &&
    auth.length <= 100
  );
}

export async function aboneligiKaydet(abonelik: unknown): Promise<{ hata?: string }> {
  const oturum = await oturumAl();
  if (!oturum || !gecerli(abonelik)) return { hata: tr.bildirim.hata };

  const supabase = await createClient();
  const { error } = await supabase.rpc("save_push_subscription", {
    p_endpoint: abonelik.endpoint,
    p_p256dh: abonelik.p256dh,
    p_auth: abonelik.auth,
  });
  if (error) {
    console.error("[bildirim] abonelik kaydedilemedi", error.code, error.message);
    return { hata: tr.bildirim.hata };
  }
  return {};
}

/** Bu cihazın aboneliğini siler (Bildirimleri kapat; çıkış). Başkasının kaydı RLS'de görünmez. */
export async function aboneligiSil(endpoint: unknown): Promise<{ hata?: string }> {
  const oturum = await oturumAl();
  if (!oturum || typeof endpoint !== "string" || !endpoint || endpoint.length > 1000) return {};

  const supabase = await createClient();
  const { error } = await supabase.from("push_subscriptions").delete().eq("endpoint", endpoint);
  if (error) {
    console.error("[bildirim] abonelik silinemedi", error.code, error.message);
    return { hata: tr.ortak.beklenmeyenHata };
  }
  return {};
}
