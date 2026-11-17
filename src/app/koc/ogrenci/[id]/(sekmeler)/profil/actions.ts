"use server";

import { refresh } from "next/cache";
import { metin } from "@/lib/auth/dogrulama";
import { rolGerekli } from "@/lib/auth/oturum";
import { tr } from "@/lib/i18n/tr";
import { uuidGecerli } from "@/lib/plan/gorev";
import type { Enums, TablesUpdate } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { tarihGecerli } from "@/lib/tarih/hafta";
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
  if (!(alan in tr.secenekler.alan)) return { hata: tr.koc.hatalar.alan };
  if (sinavTarihi && !tarihGecerli(sinavTarihi)) return { hata: tr.ogrenciDetay.profil.hatalar.tarih };

  const degisiklik: TablesUpdate<"profiles"> = {
    full_name: ad,
    phone: telefon,
    grade: sinif,
    field: alan as Enums<"student_field">,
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
