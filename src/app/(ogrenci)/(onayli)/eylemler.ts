"use server";

import type { PostgrestError } from "@supabase/supabase-js";
import { refresh } from "next/cache";
import { rolGerekli } from "@/lib/auth/oturum";
import { tr } from "@/lib/i18n/tr";
import { gorevFotograflari } from "@/lib/ogrenci/veri";
import { durumGecerli, durumHatasi, NEDEN_SINIRI, type GorevDurumu } from "@/lib/plan/durum";
import { uuidGecerli } from "@/lib/plan/gorev";
import type { Json } from "@/lib/supabase/database.types";
import { createClient } from "@/lib/supabase/server";
import { FOTOGRAF_KOVASI, yoluCoz, type Fotograf } from "@/lib/teslim/fotograf";
import { ayrintiBicimi, ayrintiHatasi, BOS_AYRINTI, type TeslimAyrintisi } from "@/lib/teslim/kurallar";

export type Sonuc = { hata?: string };

/**
 * Veritabanı hatasını Türkçe mesaja çevirir. Kilitlendi veya plan değiştiyse ekrandaki liste de güncellenir.
 * Beklenmeyen hatalar sunucu günlüğüne yazılır.
 */
function hataSonucu(islem: string, error: Pick<PostgrestError, "code" | "message">): Sonuc {
  const mesaj = durumHatasi(error.code);
  if (!mesaj) {
    console.error(`[öğrenci] ${islem} başarısız`, error.code, error.message);
    return { hata: tr.ortak.beklenmeyenHata };
  }
  if (error.code === "42501" || error.code === "P0002") refresh();
  return { hata: mesaj };
}

/** Yapılamadı nedeni: kırpılmış metin ya da hata. */
function nedenOku(durum: GorevDurumu, neden: unknown): { metin: string } | Sonuc {
  const metin = typeof neden === "string" ? neden.trim() : "";
  if (durum === "yapilamadi") {
    if (!metin) return { hata: tr.ogrenci.hatalar.neden };
    if (metin.length > NEDEN_SINIRI) return { hata: tr.ogrenci.hatalar.uzun };
  }
  return { metin };
}

/**
 * Öğrencinin görev durumunu kaydeder (karttaki tek dokunuş). Teslim ayrıntılarına dokunmaz;
 * yalnızca "Yapılamadı"ya geçişte sayılar ve süre veritabanında silinir.
 * Veritabanında public.set_task_status: atomik, RLS'ye tabi. 2 gün kilidi, fotoğraf zorunluluğu ve yetki
 * veritabanında denetlenir; buradaki kontroller yalnızca erken uyarıdır.
 */
export async function durumDegistir(gorevId: string, durum: string, neden?: string): Promise<Sonuc> {
  await rolGerekli("student");
  if (!uuidGecerli(gorevId) || !durumGecerli(durum)) return { hata: tr.ogrenci.hatalar.gorevBulunamadi };
  const n = nedenOku(durum, neden);
  if (!("metin" in n)) return n;

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_task_status", {
    p_task: gorevId,
    p_status: durum,
    ...(durum === "yapilamadi" ? { p_reason: n.metin } : {}),
  });
  if (error) return hataSonucu("durum kaydı", error);

  refresh();
  return {};
}

/**
 * "Ayrıntı" penceresinin Kaydet'i: durum, neden ve teslim ayrıntıları tek çağrıda (atomik).
 * "Yapılamadı"da yalnızca not gönderilir; sayılar ve süre veritabanında silinir.
 */
export async function teslimKaydet(gorevId: string, durum: string, neden: string | undefined, ayrinti: unknown): Promise<Sonuc> {
  await rolGerekli("student");
  if (!uuidGecerli(gorevId) || !durumGecerli(durum)) return { hata: tr.ogrenci.hatalar.gorevBulunamadi };
  if (!ayrintiBicimi(ayrinti)) return { hata: tr.ogrenci.hatalar.sayi };
  const n = nedenOku(durum, neden);
  if (!("metin" in n)) return n;

  const detay: TeslimAyrintisi = durum === "yapilamadi" ? { ...BOS_AYRINTI, note: ayrinti.note } : ayrinti;
  const hata = ayrintiHatasi(detay);
  if (hata) return { hata };

  const supabase = await createClient();
  const { error } = await supabase.rpc("set_task_status", {
    p_task: gorevId,
    p_status: durum,
    ...(durum === "yapilamadi" ? { p_reason: n.metin } : {}),
    p_details: detay as Json,
  });
  if (error) return hataSonucu("teslim kaydı", error);

  refresh();
  return {};
}

/**
 * Fotoğraf yüklemeden önce teslim satırını açar (varsa olanı kullanır).
 * Dönen klasör ({öğrenci}/{teslim}) depo yolunun başıdır.
 */
export async function teslimAc(gorevId: string): Promise<{ klasor?: string; hata?: string }> {
  const oturum = await rolGerekli("student");
  if (!uuidGecerli(gorevId)) return { hata: tr.ogrenci.hatalar.gorevBulunamadi };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("open_submission", { p_task: gorevId });
  if (error) return hataSonucu("teslim açma", error);
  return { klasor: `${oturum.id}/${data}` };
}

/** Yükleme yarıda kaldıysa açılan boş teslim satırını siler (RLS yalnızca boş, kilitsiz satıra izin verir). */
export async function bosTeslimiTemizle(gorevId: string): Promise<void> {
  await rolGerekli("student");
  if (!uuidGecerli(gorevId)) return;
  const supabase = await createClient();
  await supabase.from("submissions").delete().eq("task_id", gorevId);
}

const boyutGecerli = (n: unknown) => n === null || (Number.isInteger(n) && (n as number) > 0 && (n as number) <= 20000);

/**
 * Depoya yüklenmiş dosyanın kaydını açar. Kayıt açılamazsa dosya hemen silinir (yetim kalmasın).
 */
export async function fotografKaydet(
  gorevId: string,
  yol: string,
  genislik: number | null,
  yukseklik: number | null,
): Promise<Sonuc> {
  const oturum = await rolGerekli("student");
  const parca = typeof yol === "string" ? yoluCoz(yol) : null;
  if (!uuidGecerli(gorevId) || !parca || parca.ogrenciId !== oturum.id || !boyutGecerli(genislik) || !boyutGecerli(yukseklik)) {
    return { hata: tr.ogrenci.fotograf.hatalar.genel };
  }

  const supabase = await createClient();
  const { error } = await supabase
    .from("submission_photos")
    .insert({ submission_id: parca.teslimId, storage_path: yol, width: genislik, height: yukseklik });

  if (error) {
    const { error: silmeHatasi } = await supabase.storage.from(FOTOGRAF_KOVASI).remove([yol]);
    if (silmeHatasi) console.error("[öğrenci] kaydedilemeyen fotoğraf depodan silinemedi", yol, silmeHatasi.message);
    await supabase.from("submissions").delete().eq("id", parca.teslimId);
    return hataSonucu("fotoğraf kaydı", error);
  }

  refresh();
  return {};
}

/**
 * Fotoğrafı siler: önce kayıt (son zorunlu fotoğraf kuralı burada denetlenir), sonra depodaki dosya.
 * Dosya silinemezse yetim kalır; scripts/yetim-fotograflari-temizle.mjs onu bulur.
 */
export async function fotografSil(fotoId: string): Promise<Sonuc> {
  await rolGerekli("student");
  if (!uuidGecerli(fotoId)) return { hata: tr.ogrenci.hatalar.fotografBulunamadi };

  const supabase = await createClient();
  const { data: yol, error } = await supabase.rpc("delete_submission_photo", { p_photo: fotoId });
  if (error) {
    if (error.code === "P0002") {
      refresh();
      return { hata: tr.ogrenci.hatalar.fotografBulunamadi };
    }
    return hataSonucu("fotoğraf silme", error);
  }

  const { error: silmeHatasi } = await supabase.storage.from(FOTOGRAF_KOVASI).remove([yol]);
  if (silmeHatasi) console.error("[öğrenci] fotoğraf dosyası silinemedi (yetim kaldı)", yol, silmeHatasi.message);

  refresh();
  return {};
}

/** Görevin fotoğrafları, kısa süreli imzalı bağlantılarıyla. */
export async function fotograflariGetir(gorevId: string): Promise<{ fotograflar?: Fotograf[]; hata?: string }> {
  await rolGerekli("student");
  if (!uuidGecerli(gorevId)) return { hata: tr.ogrenci.hatalar.gorevBulunamadi };
  try {
    return { fotograflar: await gorevFotograflari(gorevId) };
  } catch (e) {
    console.error("[öğrenci] fotoğraflar okunamadı", e);
    return { hata: tr.ortak.beklenmeyenHata };
  }
}
