"use server";

import { refresh } from "next/cache";
import { redirect, RedirectType } from "next/navigation";
import { metin } from "@/lib/auth/dogrulama";
import { rolGerekli } from "@/lib/auth/oturum";
import { tr } from "@/lib/i18n/tr";
import { adEslesiyor } from "@/lib/koc/ad-onayi";
import { alanDogrula } from "@/lib/koc/alan";
import { uuidGecerli } from "@/lib/plan/gorev";
import { createAdminClient } from "@/lib/supabase/admin";
import type { TablesUpdate } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { tarihGecerli } from "@/lib/tarih/hafta";
import { klasoruSil } from "@/lib/teslim/depo-temizlik";
import { telefonNormallestir } from "@/lib/telefon";

export type ProfilDurumu = { hata?: string; kaydedildi?: number };

/*
 * Öğrenci profili ve arşiv. Koçun kendi oturumuyla (RLS altında); admin anahtarı kullanılmaz.
 * Hafta başlangıç günü kuralı (YK011) ve "yalnızca koç" kuralları veritabanındadır.
 */

/** Profil düzenleme. Hafta başlangıç günü kilitliyse form o alanı göndermez; o zaman değişmez. */
export async function profilKaydet(ogrenciId: string, _onceki: ProfilDurumu, formData: FormData): Promise<ProfilDurumu> {
  const koc = await rolGerekli("coach");
  if (!uuidGecerli(ogrenciId)) return { hata: tr.koc.hatalar.ogrenciBulunamadi };

  const ad = metin(formData, "adSoyad");
  const telefon = telefonNormallestir(metin(formData, "telefon"));
  const sinif = metin(formData, "sinif");
  const alan = metin(formData, "alan");
  const hedef = metin(formData, "hedef");
  const sinavTarihi = metin(formData, "sinavTarihi");
  const haftaBasiMetni = formData.has("haftaBasi") ? metin(formData, "haftaBasi") : null;

  if (!ad) return { hata: tr.koc.hatalar.adSoyad };
  if (!telefon) return { hata: tr.koc.hatalar.telefon };
  if (!(sinif in tr.secenekler.sinif)) return { hata: tr.koc.hatalar.sinif };
  const alanSonucu = alanDogrula(sinif, alan);
  if (alanSonucu.hata !== undefined) return { hata: alanSonucu.hata };
  if (sinavTarihi && !tarihGecerli(sinavTarihi)) return { hata: tr.ogrenciDetay.profil.hatalar.tarih };

  const degisiklik: TablesUpdate<"profiles"> = {
    full_name: ad,
    phone: telefon,
    grade: sinif,
    field: alanSonucu.alan,
    target: hedef || null,
    exam_date: sinavTarihi || null,
  };
  if (haftaBasiMetni !== null) {
    const gun = Number(haftaBasiMetni);
    if (!Number.isInteger(gun) || gun < 1 || gun > 7) return { hata: tr.koc.hatalar.haftaBasi };
    degisiklik.week_start_day = gun;
  }

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .update(degisiklik)
    .eq("id", ogrenciId)
    .eq("coach_id", koc.id)
    .eq("role", "student")
    .select("id");
  if (error) {
    if (error.code === "YK011") return { hata: tr.ogrenciDetay.profil.hatalar.haftaBasi };
    console.error("[profil] kaydedilemedi", error.code, error.message);
    return { hata: tr.ortak.beklenmeyenHata };
  }
  if (!data.length) return { hata: tr.koc.hatalar.ogrenciBulunamadi };

  refresh();
  return { kaydedildi: Date.now() };
}

/** Arşivle / arşivden çıkar. Arşivdeki öğrenci panelde, incelemede ve sayaçlarda görünmez; verisi silinmez. */
export async function arsivDurumu(ogrenciId: string, arsiv: boolean): Promise<{ hata?: string }> {
  const koc = await rolGerekli("coach");
  if (!uuidGecerli(ogrenciId) || typeof arsiv !== "boolean") return { hata: tr.koc.hatalar.ogrenciBulunamadi };

  const supabase = await createClient();
  const { data, error } = await supabase
    .from("profiles")
    .update({ archived: arsiv })
    .eq("id", ogrenciId)
    .eq("coach_id", koc.id)
    .eq("role", "student")
    .select("id");
  if (error) {
    console.error("[profil] arşiv değiştirilemedi", error.code, error.message);
    return { hata: tr.ortak.beklenmeyenHata };
  }
  if (!data.length) return { hata: tr.koc.hatalar.ogrenciBulunamadi };

  refresh();
  return {};
}

/**
 * Öğrenciyi sil (KVKK): arşivdeki öğrencinin tüm verisi kalıcı olarak silinir. Geri alınamaz.
 *
 * 1) Yetki: koçun kendi oturumuyla (RLS) öğrenci bu koçun mu, arşivde mi, yazılan ad tutuyor mu?
 *    Bunlar tutmadan admin istemcisi açılmaz. Koç kendini silemez (rol "student" olmalı).
 * 2) Depo: submission-photos/{öğrenci}/ klasörünün tamamı. Yarıda kalırsa DURULUR, hesap silinmez;
 *    koç tekrar dener (silinmiş dosyalar yeniden listelenmez).
 * 3) Hesap: auth kullanıcısı silinir; veritabanı satırları (hafta, not, görev, teslim, fotoğraf kaydı, yorum,
 *    onay, profil) cascade ile gider.
 * 4) Klasör bir kez daha süpürülür (2 ile 3 arasında yüklenen dosya kalmasın). 5) Auth denetim kayıtları
 *    temizlenir. 6) Kişisel verisiz silme kaydı yazılır. 4–5 hata verirse öğrenci yine silinmiştir; koç uyarılır,
 *    kalan dosyaları yetim dosya betiği toplar.
 */
export async function ogrenciSil(ogrenciId: string, yazilanAd: string): Promise<{ hata?: string }> {
  const koc = await rolGerekli("coach");
  const h = tr.ogrenciDetay.profil.sil.hatalar;
  if (!uuidGecerli(ogrenciId) || typeof yazilanAd !== "string" || ogrenciId === koc.id) {
    return { hata: tr.koc.hatalar.ogrenciBulunamadi };
  }

  const supabase = await createClient();
  const { data: o, error } = await supabase
    .from("profiles")
    .select("id, full_name, archived, consents(id)")
    .eq("id", ogrenciId)
    .eq("coach_id", koc.id)
    .eq("role", "student")
    .maybeSingle();
  if (error) {
    console.error("[sil] öğrenci okunamadı", error.code, error.message);
    return { hata: tr.ortak.beklenmeyenHata };
  }
  if (!o) return { hata: tr.koc.hatalar.ogrenciBulunamadi };
  if (!o.archived) return { hata: h.arsivdeDegil };
  if (!adEslesiyor(yazilanAd, o.full_name)) return { hata: h.ad };

  // Yetki kontrolü tamam: bundan sonra admin istemcisi.
  const admin = createAdminClient();
  const { data: kullanici } = await admin.auth.admin.getUserById(o.id);
  const eposta = kullanici.user?.email ?? null;

  let dosya: number;
  try {
    dosya = await klasoruSil(admin, o.id);
  } catch (e) {
    console.error("[sil] dosyalar silinemedi; hesap silinmedi", e);
    return { hata: h.dosyalar };
  }

  const { error: hesapHatasi } = await admin.auth.admin.deleteUser(o.id);
  if (hesapHatasi) {
    console.error("[sil] hesap silinemedi", hesapHatasi.code, hesapHatasi.message);
    return { hata: h.hesap };
  }

  // Öğrenci artık yok; buradan sonraki hatalar silmeyi geri almaz, yalnızca koçu uyarır.
  let eksik = false;
  try {
    dosya += await klasoruSil(admin, o.id);
  } catch (e) {
    eksik = true;
    console.error("[sil] son süpürmede dosya kaldı (yetim dosya betiği toplar)", e);
  }
  const { error: denetimHatasi } = await admin.rpc("purge_auth_audit_log", { p_user: o.id, p_email: eposta ?? undefined });
  if (denetimHatasi) {
    eksik = true;
    console.error("[sil] auth denetim kayıtları silinemedi", denetimHatasi.code, denetimHatasi.message);
  }
  const { error: kayitHatasi } = await supabase
    .from("student_deletions")
    .insert({ had_consent: o.consents.length > 0, photo_count: dosya });
  if (kayitHatasi) console.error("[sil] silme kaydı yazılamadı", kayitHatasi.code, kayitHatasi.message);

  redirect(eksik ? "/koc?silindi=eksik" : "/koc?silindi=1", RedirectType.replace);
}
