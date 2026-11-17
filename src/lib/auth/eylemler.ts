"use server";

import { redirect } from "next/navigation";
import { tr } from "@/lib/i18n/tr";
import { siteAdresi } from "@/lib/site-adresi";
import { createClient } from "@/lib/supabase/server";
import {
  KVKK_SURUMU,
  authHataMesaji,
  epostaGecerli,
  kvkkOku,
  metin,
  sifreHatasi,
  type KvkkOnayi,
} from "./dogrulama";
import { anaSayfa, rolOku } from "./roller";

// ---------------------------------------------------------------------------
// Giriş / çıkış
// ---------------------------------------------------------------------------

export type GirisDurumu = { hata?: string; eposta?: string };

export async function girisYap(_onceki: GirisDurumu, formData: FormData): Promise<GirisDurumu> {
  const eposta = metin(formData, "eposta").toLowerCase();
  const sifre = formData.get("sifre");
  if (!eposta || typeof sifre !== "string" || !sifre) {
    return { hata: tr.giris.hatalar.eksik, eposta };
  }

  const supabase = await createClient();
  const { data, error } = await supabase.auth.signInWithPassword({ email: eposta, password: sifre });
  if (error) return { hata: authHataMesaji(error), eposta };

  const ev = anaSayfa(rolOku(data.user.app_metadata));
  if (!ev) {
    await supabase.auth.signOut();
    return { hata: tr.giris.hatalar.desteklenmeyenRol, eposta };
  }
  redirect(ev);
}

export async function cikisYap() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/giris");
}

// ---------------------------------------------------------------------------
// Şifremi unuttum: e-postaya /sifre-yenile bağlantısı gönderir
// ---------------------------------------------------------------------------

export type SifremiUnuttumDurumu = { hata?: string; gonderildi?: boolean; eposta?: string };

export async function sifreBaglantisiGonder(
  _onceki: SifremiUnuttumDurumu,
  formData: FormData,
): Promise<SifremiUnuttumDurumu> {
  const eposta = metin(formData, "eposta").toLowerCase();
  if (!epostaGecerli(eposta)) return { hata: tr.sifremiUnuttum.hatalar.eposta, eposta };

  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(eposta, {
    redirectTo: `${await siteAdresi()}/sifre-yenile`,
  });
  // Hesabın var olup olmadığını belli etmemek için yalnızca hız sınırı hatası gösterilir.
  if (error?.code === "over_email_send_rate_limit" || error?.code === "over_request_rate_limit") {
    return { hata: tr.ortak.cokDeneme, eposta };
  }
  return { gonderildi: true };
}

// ---------------------------------------------------------------------------
// Davet ve şifre yenileme bağlantıları
//
// Bağlantıdaki "t" değeri, Supabase'in tek kullanımlık şifre yenileme kodudur (token_hash).
// Kod, sayfa açılınca değil form gönderilince kullanılır; böylece WhatsApp'ın bağlantı
// önizlemesi kodu tüketemez. Kod kullanıldıktan sonra bir adım başarısız olursa form,
// açılmış olan oturumla (kodsuz) tekrar gönderilir.
// ---------------------------------------------------------------------------

export type SifreBelirlemeDurumu = { hata?: string; kodKullanildi?: boolean };

type Supabase = Awaited<ReturnType<typeof createClient>>;

/** Kodla oturum açar; kod yoksa mevcut oturumu kullanır. Kullanıcının rolünü döner. */
async function kodlaOturumAc(
  supabase: Supabase,
  formData: FormData,
): Promise<{ hata: string } | { id: string; rol: ReturnType<typeof rolOku> }> {
  const kod = metin(formData, "t");
  if (kod) {
    const { data, error } = await supabase.auth.verifyOtp({ type: "recovery", token_hash: kod });
    if (error || !data.user) return { hata: error ? authHataMesaji(error) : tr.sifre.hatalar.baglantiGecersiz };
    return { id: data.user.id, rol: rolOku(data.user.app_metadata) };
  }

  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return { hata: tr.sifre.hatalar.baglantiGecersiz };
  return { id: claims.sub, rol: rolOku(claims.app_metadata) };
}

async function sifreyiKaydet(
  formData: FormData,
  kvkk: KvkkOnayi | null,
): Promise<SifreBelirlemeDurumu> {
  const kodVardi = Boolean(metin(formData, "t"));
  const supabase = await createClient();

  const oturum = await kodlaOturumAc(supabase, formData);
  if ("hata" in oturum) return { hata: oturum.hata };

  const { error } = await supabase.auth.updateUser({ password: String(formData.get("sifre")) });
  if (error) return { hata: authHataMesaji(error), kodKullanildi: kodVardi || undefined };

  if (kvkk && oturum.rol === "student") {
    const { data: mevcut } = await supabase.from("consents").select("id").limit(1);
    if (!mevcut?.length) {
      // Kayıt başarısız olursa öğrenci, öğrenci sayfalarına girmeden önce /onay'a yönlendirilir.
      await supabase.from("consents").insert({
        version: KVKK_SURUMU,
        explicit_consent: true,
        is_minor: kvkk.isMinor,
        parent_consent: kvkk.parentConsent,
      });
    }
  }

  redirect(anaSayfa(oturum.rol) ?? "/giris");
}

/** /davet: ilk şifre + KVKK onayı. */
export async function davetiTamamla(
  onceki: SifreBelirlemeDurumu,
  formData: FormData,
): Promise<SifreBelirlemeDurumu> {
  // Kod kullanılmadan önce tüm alanlar kontrol edilir.
  const sifreHata = sifreHatasi(formData);
  if (sifreHata) return { hata: sifreHata, kodKullanildi: onceki.kodKullanildi };
  const kvkk = kvkkOku(formData);
  if ("hata" in kvkk) return { hata: kvkk.hata, kodKullanildi: onceki.kodKullanildi };

  return sifreyiKaydet(formData, kvkk.onay);
}

/** /sifre-yenile: yeni şifre. */
export async function sifreyiYenile(
  onceki: SifreBelirlemeDurumu,
  formData: FormData,
): Promise<SifreBelirlemeDurumu> {
  const sifreHata = sifreHatasi(formData);
  if (sifreHata) return { hata: sifreHata, kodKullanildi: onceki.kodKullanildi };

  return sifreyiKaydet(formData, null);
}
