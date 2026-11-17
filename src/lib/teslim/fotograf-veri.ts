import "server-only";
import { createClient } from "@/lib/supabase/server";
import { FOTOGRAF_KOVASI, IMZA_SURESI, type Fotograf } from "@/lib/teslim/fotograf";

/**
 * Görevin fotoğrafları, kısa süreli imzalı bağlantılarıyla (private bucket). RLS: öğrenci yalnızca kendi görevini, koç yalnızca kendi öğrencisinin görevini görür.
 * Bağlantı üretilemeyen fotoğraf url: null ile döner (ekranda "görüntülenemedi").
 */
export async function gorevFotograflari(gorevId: string): Promise<Fotograf[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("submission_photos")
    .select("id, storage_path, width, height, created_at, submissions!inner(task_id)")
    .eq("submissions.task_id", gorevId)
    .order("created_at");
  if (error) throw new Error(`Fotoğraflar okunamadı: ${error.code} ${error.message}`);
  if (!data.length) return [];

  const { data: imzalar } = await supabase.storage
    .from(FOTOGRAF_KOVASI)
    .createSignedUrls(
      data.map((f) => f.storage_path),
      IMZA_SURESI,
    );
  const url = new Map((imzalar ?? []).map((i) => [i.path, i.error ? null : i.signedUrl]));

  return data.map((f) => ({
    id: f.id,
    url: url.get(f.storage_path) ?? null,
    genislik: f.width,
    yukseklik: f.height,
  }));
}
