import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

/**
 * Davet / şifre yenileme bağlantısındaki koddan hesabın e-postası (public.recovery_link_email).
 * Formda salt okunur "username" alanında gösterilir; iPhone şifreyi e-postayla birlikte kaydetsin diye.
 *
 * Yetki: kodun kendisi. Kodu bilen zaten bu hesabın şifresini belirleyebilir; fonksiyon yalnızca geçerli
 * (24 saatten yeni, yerine yenisi üretilmemiş) kod için e-posta döner ve kodu HARCAMAZ (kod yine yalnızca form
 * gönderilince verifyOtp ile kullanılır).
 *
 * E-posta yalnızca form alanına yazılır: sayfa başlığına, meta etiketlerine (bağlantı önizlemesi) konmaz.
 * Herhangi bir hata olursa null döner; form e-posta alanı olmadan bugünkü gibi çalışır.
 */
export async function baglantiEpostasi(kod: string): Promise<string | null> {
  try {
    const { data, error } = await createAdminClient().rpc("recovery_link_email", {
      p_token_hash: kod,
    });
    if (error) {
      console.error("recovery_link_email:", error.code, error.message);
      return null;
    }
    return data || null;
  } catch (hata) {
    console.error("recovery_link_email:", hata);
    return null;
  }
}
