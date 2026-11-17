"use server";

import { refresh } from "next/cache";
import { authHataMesaji, epostaGecerli, metin } from "@/lib/auth/dogrulama";
import { rolGerekli } from "@/lib/auth/oturum";
import { tr } from "@/lib/i18n/tr";
import type { UygulamaKapsami } from "@/lib/koc/sinav-tarihi";
import { siteAdresi } from "@/lib/site-adresi";
import { createAdminClient } from "@/lib/supabase/admin";
import type { Database } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { tarihGecerli } from "@/lib/tarih/hafta";
import { telefonNormallestir } from "@/lib/telefon";

export type BaglantiBilgisi = {
  ad: string;
  telefon: string | null;
  baglanti: string;
  tur: "davet" | "yenile";
};
export type BaglantiDurumu = { hata?: string; baglanti?: BaglantiBilgisi };

/**
 * Öğrencinin tek kullanımlık şifre belirleme bağlantısı. E-posta gönderilmez.
 * Yeni bağlantı üretilince öncekiler geçersiz olur. Süre: Supabase Auth "OTP expiry" (24 saat).
 */
async function baglantiOlustur(eposta: string, tur: BaglantiBilgisi["tur"]) {
  const admin = createAdminClient();
  const { data, error } = await admin.auth.admin.generateLink({ type: "recovery", email: eposta });
  if (error || !data.properties?.hashed_token) return null;
  const yol = tur === "davet" ? "/davet" : "/sifre-yenile";
  return `${await siteAdresi()}${yol}?t=${encodeURIComponent(data.properties.hashed_token)}`;
}

// ---------------------------------------------------------------------------
// Öğrenci ekle
// ---------------------------------------------------------------------------

type Alan = Database["public"]["Enums"]["student_field"];

export async function ogrenciEkle(_onceki: BaglantiDurumu, formData: FormData): Promise<BaglantiDurumu> {
  const koc = await rolGerekli("coach");

  const ad = metin(formData, "adSoyad");
  const eposta = metin(formData, "eposta").toLowerCase();
  const telefon = telefonNormallestir(metin(formData, "telefon"));
  const sinif = metin(formData, "sinif");
  const alan = metin(formData, "alan");
  const hedef = metin(formData, "hedef");
  const haftaBasi = Number(metin(formData, "haftaBasi"));

  if (!ad) return { hata: tr.koc.hatalar.adSoyad };
  if (!epostaGecerli(eposta)) return { hata: tr.koc.hatalar.eposta };
  if (!telefon) return { hata: tr.koc.hatalar.telefon };
  if (!(sinif in tr.secenekler.sinif)) return { hata: tr.koc.hatalar.sinif };
  if (!(alan in tr.secenekler.alan)) return { hata: tr.koc.hatalar.alan };
  if (!Number.isInteger(haftaBasi) || haftaBasi < 1 || haftaBasi > 7) {
    return { hata: tr.koc.hatalar.haftaBasi };
  }

  // Hesap: rol ve koç yalnızca app_metadata'ya yazılır (profil bir trigger'la eşitlenir).
  const admin = createAdminClient();
  const { data: yeni, error } = await admin.auth.admin.createUser({
    email: eposta,
    email_confirm: true,
    app_metadata: { role: "student", coach_id: koc.id },
    user_metadata: { full_name: ad },
  });
  if (error || !yeni.user) return { hata: error ? authHataMesaji(error) : tr.ortak.beklenmeyenHata };

  // Profilin geri kalanı koçun kendi oturumuyla (RLS altında) yazılır.
  // Satır güncellenemezse (ör. öğrenci koça bağlanamadıysa) hesap geri alınır.
  const supabase = await createClient();
  const { data: guncellenen, error: profilHatasi } = await supabase
    .from("profiles")
    .update({
      full_name: ad,
      phone: telefon,
      grade: sinif,
      field: alan as Alan,
      target: hedef || null,
      week_start_day: haftaBasi,
    })
    .eq("id", yeni.user.id)
    .select("id");
  if (profilHatasi || !guncellenen?.length) {
    await admin.auth.admin.deleteUser(yeni.user.id);
    return { hata: tr.ortak.beklenmeyenHata };
  }

  const baglanti = await baglantiOlustur(eposta, "davet");
  if (!baglanti) return { hata: tr.koc.hatalar.baglantiUretilemedi };

  return { baglanti: { ad, telefon, baglanti, tur: "davet" } };
}

// ---------------------------------------------------------------------------
// Yeni bağlantı üret
// ---------------------------------------------------------------------------

export async function yeniBaglantiUret(ogrenciId: string): Promise<BaglantiDurumu> {
  const koc = await rolGerekli("coach");

  // RLS: koç yalnızca kendi öğrencilerini görür.
  const supabase = await createClient();
  const { data: ogrenci } = await supabase
    .from("profiles")
    .select("id, full_name, phone, consents(id)")
    .eq("id", ogrenciId)
    .eq("coach_id", koc.id)
    .eq("role", "student")
    .maybeSingle();
  if (!ogrenci) return { hata: tr.koc.hatalar.ogrenciBulunamadi };

  const admin = createAdminClient();
  const { data: kullanici } = await admin.auth.admin.getUserById(ogrenci.id);
  const eposta = kullanici.user?.email;
  if (!eposta) return { hata: tr.koc.hatalar.ogrenciBulunamadi };

  // Onay vermiş öğrenci hesabını kullanmaya başlamıştır: şifre yenileme bağlantısı.
  const tur = ogrenci.consents.length > 0 ? "yenile" : "davet";
  const baglanti = await baglantiOlustur(eposta, tur);
  if (!baglanti) return { hata: tr.ortak.beklenmeyenHata };

  return { baglanti: { ad: ogrenci.full_name, telefon: ogrenci.phone, baglanti, tur } };
}

// ---------------------------------------------------------------------------
// YKS tarihini tüm aktif öğrencilere uygula
// ---------------------------------------------------------------------------

export type TopluTarihDurumu = { hata?: string; guncellenen?: number };

/**
 * Seçilen sınav tarihini koçun arşivde olmayan tüm öğrencilerine yazar. Tek UPDATE (hepsi ya da hiçbiri), koçun
 * kendi oturumuyla (RLS altında). "bos": yalnızca tarihi girilmemişler; "hepsi": farklı tarihi olanlar da değişir
 * (ekran önce sorar). Zaten bu tarihi taşıyanlara dokunulmaz.
 */
export async function sinavTarihiUygula(tarih: string, kapsam: UygulamaKapsami): Promise<TopluTarihDurumu> {
  const koc = await rolGerekli("coach");
  if (!tarihGecerli(tarih)) return { hata: tr.ogrenciDetay.profil.hatalar.tarih };
  if (kapsam !== "bos" && kapsam !== "hepsi") return { hata: tr.ortak.beklenmeyenHata };

  const supabase = await createClient();
  let sorgu = supabase
    .from("profiles")
    .update({ exam_date: tarih })
    .eq("coach_id", koc.id)
    .eq("role", "student")
    .eq("archived", false);
  sorgu = kapsam === "bos" ? sorgu.is("exam_date", null) : sorgu.or(`exam_date.is.null,exam_date.neq.${tarih}`);
  const { data, error } = await sorgu.select("id");
  if (error) {
    console.error("[sınav tarihi] toplu yazılamadı", error.code, error.message);
    return { hata: tr.ortak.beklenmeyenHata };
  }

  refresh();
  return { guncellenen: data.length };
}
