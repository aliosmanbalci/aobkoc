import type { AuthError } from "@supabase/supabase-js";
import { tr } from "@/lib/i18n/tr";

/** Onaylanan aydınlatma metninin sürümü. Metin değişirse bu değer de değişmelidir. */
export const KVKK_SURUMU = "2026-11-17.2";

export const EN_KISA_SIFRE = 8;

export function metin(formData: FormData, ad: string) {
  const deger = formData.get(ad);
  return typeof deger === "string" ? deger.trim() : "";
}

export function isaretli(formData: FormData, ad: string) {
  return formData.get(ad) === "on";
}

export function epostaGecerli(eposta: string) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(eposta);
}

/** İki şifre alanını kontrol eder; hata varsa mesajı döner. */
export function sifreHatasi(formData: FormData): string | null {
  const sifre = formData.get("sifre");
  const tekrar = formData.get("sifreTekrar");
  if (typeof sifre !== "string" || sifre.length < EN_KISA_SIFRE) return tr.sifre.hatalar.kisa;
  if (sifre !== tekrar) return tr.sifre.hatalar.eslesmiyor;
  return null;
}

export type KvkkOnayi = { isMinor: boolean; parentConsent: boolean };

/** KVKK kutularını kontrol eder. */
export function kvkkOku(formData: FormData): { hata: string } | { onay: KvkkOnayi } {
  if (!isaretli(formData, "aydinlatma")) return { hata: tr.kvkk.hatalar.aydinlatma };
  if (!isaretli(formData, "acikRiza")) return { hata: tr.kvkk.hatalar.acikRiza };
  const isMinor = isaretli(formData, "resitDegil");
  const parentConsent = isMinor && isaretli(formData, "veliOnayi");
  if (isMinor && !parentConsent) return { hata: tr.kvkk.hatalar.veliOnayi };
  return { onay: { isMinor, parentConsent } };
}

/** Supabase Auth hatasını kullanıcıya gösterilecek Türkçe mesaja çevirir. */
export function authHataMesaji(hata: AuthError): string {
  switch (hata.code) {
    case "invalid_credentials":
      return tr.giris.hatalar.bilgiYanlis;
    case "otp_expired":
    case "flow_state_expired":
    case "flow_state_not_found":
    case "bad_jwt":
    case "session_not_found":
      return tr.sifre.hatalar.baglantiGecersiz;
    case "same_password":
      return tr.sifre.hatalar.ayni;
    case "weak_password":
      return tr.sifre.hatalar.zayif;
    case "email_exists":
      return tr.koc.hatalar.epostaKayitli;
    case "email_address_invalid":
      return tr.koc.hatalar.eposta;
    case "over_request_rate_limit":
    case "over_email_send_rate_limit":
      return tr.ortak.cokDeneme;
    default:
      return tr.ortak.beklenmeyenHata;
  }
}
