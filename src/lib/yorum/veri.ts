import "server-only";
/**
 * Yorumların okunması. Koç ve öğrenci kendi oturumuyla (RLS altında) okur:
 * öğrenci yalnızca yayınlanmış haftalarındaki görevlerin, koç yalnızca kendi öğrencilerinin yorumlarını görür.
 */
import { createClient } from "@/lib/supabase/server";
import type { Yorum } from "./yorum";

/** Görevin yorumları, eskiden yeniye. */
export async function gorevYorumlari(gorevId: string, kullaniciId: string): Promise<Yorum[]> {
  const supabase = await createClient();
  const { data, error } = await supabase
    .from("comments")
    .select("id, body, created_at, read_at, author_id, yazar:profiles!comments_author_id_fkey(full_name)")
    .eq("task_id", gorevId)
    .order("created_at")
    .order("id");
  if (error) throw new Error(`Yorumlar okunamadı: ${error.code} ${error.message}`);

  return data.map((y) => ({
    id: y.id,
    metin: y.body,
    zaman: y.created_at,
    okundu: y.read_at,
    benim: y.author_id === kullaniciId,
    yazar: y.yazar?.full_name ?? "",
  }));
}
