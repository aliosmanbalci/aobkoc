"use server";

import { refresh } from "next/cache";
import { rolGerekli } from "@/lib/auth/oturum";
import { haftaYayiniBildir } from "@/lib/bildirim/olaylar";
import { tr } from "@/lib/i18n/tr";
import { gorevFormuOku, silinebilir, SINIR, uuidGecerli } from "@/lib/plan/gorev";
import { createClient } from "@/lib/supabase/server";
import { teslimVarMi } from "@/lib/teslim/kurallar";
import { haftaBasi, haftaGunuGecerli, haftaIcinde, tarihGecerli, type Tarih } from "@/lib/tarih/hafta";

/*
 * Haftalık plan işlemleri. Hepsi koçun kendi oturumuyla çalışır (RLS altında); admin anahtarı kullanılmaz.
 * Her işlem önce öğrencinin bu koça bağlı olduğunu ve hafta başlangıcının öğrencinin
 * hafta başlangıç gününe uyduğunu doğrular, sonunda sayfayı yeniler.
 */

export type Sonuc = { hata?: string };
export type NotDurumu = { hata?: string; kaydedildi?: number };

/** Beklenmeyen veritabanı hatası: ayrıntı sunucu günlüğüne yazılır, kullanıcıya genel mesaj gösterilir. */
function beklenmeyen(islem: string, error: { code?: string; message?: string } | null): Sonuc {
  console.error(`[plan] ${islem} başarısız`, error?.code, error?.message);
  return { hata: tr.ortak.beklenmeyenHata };
}

type Baglam = { supabase: Awaited<ReturnType<typeof createClient>>; ogrenciId: string; basi: Tarih };

async function baglamAl(ogrenciId: string, basi: string): Promise<Baglam | { hata: string }> {
  const koc = await rolGerekli("coach");
  if (!uuidGecerli(ogrenciId)) return { hata: tr.koc.hatalar.ogrenciBulunamadi };
  if (!tarihGecerli(basi)) return { hata: tr.plan.hatalar.hafta };

  const supabase = await createClient();
  const { data: ogrenci } = await supabase
    .from("profiles")
    .select("id, week_start_day")
    .eq("id", ogrenciId)
    .eq("coach_id", koc.id)
    .eq("role", "student")
    .maybeSingle();
  if (!ogrenci) return { hata: tr.koc.hatalar.ogrenciBulunamadi };

  // Hafta başlangıcı öğrencinin başlangıç gününe uymalı; ya da (gün sonradan değiştiyse) kayıtlı bir haftanın başlangıcı olmalı.
  const gun = ogrenci.week_start_day;
  if (!haftaGunuGecerli(gun)) return { hata: tr.plan.hatalar.hafta };
  if (haftaBasi(basi, gun) !== basi) {
    const { data: kayit } = await supabase
      .from("weeks")
      .select("id")
      .eq("student_id", ogrenciId)
      .eq("start_date", basi)
      .maybeSingle();
    if (!kayit) return { hata: tr.plan.hatalar.hafta };
  }

  return { supabase, ogrenciId, basi };
}

/** Haftanın kaydı; yoksa (taslak olarak) açılır. Çift tıklamada iki hafta oluşmaz. */
async function haftaHazirla(b: Baglam): Promise<string | null> {
  await b.supabase
    .from("weeks")
    .upsert({ student_id: b.ogrenciId, start_date: b.basi }, { onConflict: "student_id,start_date", ignoreDuplicates: true });
  return haftaIdBul(b);
}

/** Haftanın mevcut kaydı (açmaz). */
async function haftaIdBul({ supabase, ogrenciId, basi }: Baglam): Promise<string | null> {
  const { data } = await supabase
    .from("weeks")
    .select("id")
    .eq("student_id", ogrenciId)
    .eq("start_date", basi)
    .maybeSingle();
  return data?.id ?? null;
}

/** O günün son sırasından sonraki sıra numarası. */
async function sonrakiSira({ supabase, ogrenciId }: Baglam, tarih: Tarih): Promise<number> {
  const { data } = await supabase
    .from("tasks")
    .select("sort_order")
    .eq("student_id", ogrenciId)
    .eq("date", tarih)
    .order("sort_order", { ascending: false })
    .limit(1)
    .maybeSingle();
  return data ? data.sort_order + 1 : 0;
}

// ---------------------------------------------------------------------------
// Görev ekle / düzenle
// ---------------------------------------------------------------------------

/**
 * Yeni görev (gorevId tarayıcıda üretilir; ekrandaki geçici kart ile kaydın kimliği aynı olur)
 * veya mevcut görevin düzenlenmesi.
 */
export async function gorevKaydet(
  ogrenciId: string,
  basi: string,
  gorevId: string,
  yeni: boolean,
  formData: FormData,
): Promise<Sonuc> {
  const b = await baglamAl(ogrenciId, basi);
  if ("hata" in b) return b;
  if (!uuidGecerli(gorevId)) return { hata: tr.plan.hatalar.gorevBulunamadi };

  const { girdi, hata } = gorevFormuOku(formData);
  if (hata !== null) return { hata };
  if (!haftaIcinde(girdi.date, b.basi)) return { hata: tr.plan.hatalar.gun };

  if (yeni) {
    const haftaId = await haftaHazirla(b);
    if (!haftaId) return { hata: tr.ortak.beklenmeyenHata };
    const { error } = await b.supabase.from("tasks").insert({
      id: gorevId,
      week_id: haftaId,
      student_id: ogrenciId,
      sort_order: await sonrakiSira(b, girdi.date),
      ...girdi,
    });
    if (error) return beklenmeyen("görev ekleme", error);
  } else {
    const { data: eski } = await b.supabase
      .from("tasks")
      .select("date")
      .eq("id", gorevId)
      .eq("student_id", ogrenciId)
      .maybeSingle();
    if (!eski) return { hata: tr.plan.hatalar.gorevBulunamadi };
    const gunDegisti = eski.date !== girdi.date;
    const { data, error } = await b.supabase
      .from("tasks")
      .update({ ...girdi, ...(gunDegisti ? { sort_order: await sonrakiSira(b, girdi.date) } : {}) })
      .eq("id", gorevId)
      .eq("student_id", ogrenciId)
      .select("id");
    if (error) return beklenmeyen("görev düzenleme", error);
    if (!data.length) return { hata: tr.plan.hatalar.gorevBulunamadi };
  }

  refresh();
  return {};
}

// ---------------------------------------------------------------------------
// Sil
// ---------------------------------------------------------------------------

export async function gorevSil(ogrenciId: string, basi: string, gorevId: string): Promise<Sonuc> {
  const b = await baglamAl(ogrenciId, basi);
  if ("hata" in b) return b;
  if (!uuidGecerli(gorevId)) return { hata: tr.plan.hatalar.gorevBulunamadi };

  // Öğrencinin işaretlediği (durum "bekliyor" değil) veya teslim girdiği görev silinmez (boş teslim satırı sayılmaz).
  const { data: gorev } = await b.supabase
    .from("tasks")
    .select("status, submissions(solved, correct, wrong, blank, minutes, note, reason_if_failed, submission_photos(count))")
    .eq("id", gorevId)
    .eq("student_id", ogrenciId)
    .maybeSingle();
  if (!gorev) return { hata: tr.plan.hatalar.gorevBulunamadi };
  if (!silinebilir({ status: gorev.status, teslimVar: teslimVarMi(gorev.submissions) })) {
    return { hata: tr.plan.hatalar.islemliSilinemez };
  }

  const { data, error } = await b.supabase
    .from("tasks")
    .delete()
    .eq("id", gorevId)
    .eq("student_id", ogrenciId)
    .select("id");
  if (error) return beklenmeyen("görev silme", error);
  if (!data.length) return { hata: tr.plan.hatalar.gorevBulunamadi };

  refresh();
  return {};
}

// ---------------------------------------------------------------------------
// Taşı (sürükle-bırak veya menü): yeni gün ve o günün yeni sırası
// ---------------------------------------------------------------------------

export async function gorevTasi(
  ogrenciId: string,
  basi: string,
  gorevId: string,
  tarih: string,
  sira: string[],
): Promise<Sonuc> {
  const b = await baglamAl(ogrenciId, basi);
  if ("hata" in b) return b;
  if (!uuidGecerli(gorevId) || !Array.isArray(sira) || sira.length > 100 || !sira.every(uuidGecerli)) {
    return { hata: tr.plan.hatalar.gorevBulunamadi };
  }
  if (!tarihGecerli(tarih) || !haftaIcinde(tarih, b.basi)) return { hata: tr.plan.hatalar.gun };

  const haftaId = await haftaIdBul(b);
  if (!haftaId) return { hata: tr.plan.hatalar.gorevBulunamadi };

  // Önce gün (haftanın dışına çıkamaz: veritabanı trigger'ı da denetler), sonra o günün sırası.
  const { data: tasinan, error } = await b.supabase
    .from("tasks")
    .update({ date: tarih })
    .eq("id", gorevId)
    .eq("week_id", haftaId)
    .select("id");
  if (error) return beklenmeyen("görev taşıma", error);
  if (!tasinan.length) return { hata: tr.plan.hatalar.gorevBulunamadi };

  const yeniSira = sira.includes(gorevId) ? sira : [...sira, gorevId];
  const sonuclar = await Promise.all(
    yeniSira.map((id, i) =>
      b.supabase.from("tasks").update({ sort_order: i }).eq("id", id).eq("week_id", haftaId).eq("date", tarih),
    ),
  );
  const siraHatasi = sonuclar.find((r) => r.error)?.error;
  if (siraHatasi) return beklenmeyen("görev sıralama", siraHatasi);

  refresh();
  return {};
}

// ---------------------------------------------------------------------------
// Başka günlere kopyala (aynı hafta içinde)
// ---------------------------------------------------------------------------

export async function gorevKopyala(
  ogrenciId: string,
  basi: string,
  gorevId: string,
  kopyalar: { id: string; tarih: string }[],
): Promise<Sonuc> {
  const b = await baglamAl(ogrenciId, basi);
  if ("hata" in b) return b;
  if (!uuidGecerli(gorevId) || !Array.isArray(kopyalar)) return { hata: tr.plan.hatalar.gorevBulunamadi };
  if (kopyalar.length === 0 || kopyalar.length > 7) return { hata: tr.plan.hatalar.gunSecin };
  if (!kopyalar.every((k) => uuidGecerli(k.id) && tarihGecerli(k.tarih) && haftaIcinde(k.tarih, b.basi))) {
    return { hata: tr.plan.hatalar.gun };
  }

  const haftaId = await haftaIdBul(b);
  if (!haftaId) return { hata: tr.plan.hatalar.gorevBulunamadi };
  const { data: kaynak } = await b.supabase
    .from("tasks")
    .select("week_id, exam, subject, topic, type, target_questions, target_minutes, resource, description, photo_required")
    .eq("id", gorevId)
    .eq("week_id", haftaId)
    .maybeSingle();
  if (!kaynak) return { hata: tr.plan.hatalar.gorevBulunamadi };

  // Durum ve inceleme sonucu kopyalanmaz (varsayılan: bekliyor, boş).
  const satirlar = await Promise.all(
    kopyalar.map(async (k) => ({
      ...kaynak,
      id: k.id,
      student_id: ogrenciId,
      date: k.tarih,
      sort_order: await sonrakiSira(b, k.tarih),
    })),
  );
  const { error } = await b.supabase.from("tasks").insert(satirlar);
  if (error) return beklenmeyen("görev kopyalama", error);

  refresh();
  return {};
}

// ---------------------------------------------------------------------------
// Yayınla / taslağa al
// ---------------------------------------------------------------------------

export async function haftaDurumu(ogrenciId: string, basi: string, durum: "published" | "draft"): Promise<Sonuc> {
  const b = await baglamAl(ogrenciId, basi);
  if ("hata" in b) return b;
  if (durum !== "published" && durum !== "draft") return { hata: tr.ortak.beklenmeyenHata };

  const { data: hafta } = await b.supabase
    .from("weeks")
    .select("id, tasks(count)")
    .eq("student_id", ogrenciId)
    .eq("start_date", b.basi)
    .maybeSingle();
  if (!hafta || (durum === "published" && !hafta.tasks[0]?.count)) return { hata: tr.plan.hatalar.bosYayin };

  const { error } = await b.supabase.from("weeks").update({ status: durum }).eq("id", hafta.id);
  // 23514: öğrenci haftada işlem yaptı (veritabanındaki kural).
  if (error) {
    return error.code === "23514" ? { hata: tr.plan.hatalar.taslagaAlinamaz } : beklenmeyen("hafta durumu", error);
  }

  // Öğrenciye "Yeni haftalık planın hazır" (yanıttan sonra; aynı hafta için bir kez).
  if (durum === "published") haftaYayiniBildir(ogrenciId, hafta.id, b.basi);
  refresh();
  return {};
}

// ---------------------------------------------------------------------------
// Geçen haftayı kopyala (veritabanı fonksiyonu: atomik, RLS'ye tabi)
// ---------------------------------------------------------------------------

export async function gecenHaftayiKopyala(ogrenciId: string, basi: string, ekle: boolean): Promise<Sonuc> {
  const b = await baglamAl(ogrenciId, basi);
  if ("hata" in b) return b;

  const { error } = await b.supabase.rpc("copy_previous_week", {
    p_student: ogrenciId,
    p_start: b.basi,
    p_append: ekle === true,
  });
  if (error) {
    if (error.code === "YK001") return { hata: tr.plan.gecenHafta.bos };
    if (error.code === "YK002") return { hata: tr.plan.gecenHafta.doluHata };
    return beklenmeyen("geçen haftayı kopyalama", error);
  }

  refresh();
  return {};
}

// ---------------------------------------------------------------------------
// Haftalık hedefler (öğrenci görür) ve özel not (öğrenci asla görmez)
// ---------------------------------------------------------------------------

export async function hedefleriKaydet(
  ogrenciId: string,
  basi: string,
  _onceki: NotDurumu,
  formData: FormData,
): Promise<NotDurumu> {
  const b = await baglamAl(ogrenciId, basi);
  if ("hata" in b) return b;
  const metin = String(formData.get("metin") ?? "").trim();
  if (metin.length > SINIR.not) return { hata: tr.plan.hatalar.uzun };

  const haftaId = await haftaHazirla(b);
  if (!haftaId) return { hata: tr.ortak.beklenmeyenHata };
  const { error } = await b.supabase.from("weeks").update({ goals: metin || null }).eq("id", haftaId);
  if (error) return beklenmeyen("hedef kaydetme", error);

  refresh();
  return { kaydedildi: Date.now() };
}

export async function ozelNotuKaydet(
  ogrenciId: string,
  basi: string,
  _onceki: NotDurumu,
  formData: FormData,
): Promise<NotDurumu> {
  const b = await baglamAl(ogrenciId, basi);
  if ("hata" in b) return b;
  const metin = String(formData.get("metin") ?? "").trim();
  if (metin.length > SINIR.not) return { hata: tr.plan.hatalar.uzun };

  const haftaId = await haftaHazirla(b);
  if (!haftaId) return { hata: tr.ortak.beklenmeyenHata };
  const { error } = await b.supabase
    .from("week_coach_notes")
    .upsert({ week_id: haftaId, body: metin }, { onConflict: "week_id" });
  if (error) return beklenmeyen("özel not kaydetme", error);

  refresh();
  return { kaydedildi: Date.now() };
}
