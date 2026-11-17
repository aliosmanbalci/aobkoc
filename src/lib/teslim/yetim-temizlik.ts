import "server-only";
import { createAdminClient } from "@/lib/supabase/admin";

const KOVA = "submission-photos";
const PARTI = 100;

export type YetimTemizlikSonucu = { bulunan: number; silinen: number };

/**
 * Depoda olup veritabanında kaydı olmayan ("yetim") fotoğraf dosyalarını siler.
 * Yalnızca 1 günden eski dosyalara bakar (o an yüklenmekte olan fotoğrafa dokunmamak için).
 * Vercel Cron her gün çağırır (/api/cron/yetim-fotograflar). Elle çalıştırmak için
 * scripts/yetim-fotograflari-temizle.mjs aynı işi yapar (önce listeler, --sil ile siler).
 *
 * Bir çalıştırmada en fazla 1000 dosya (Supabase API satır sınırı); kalanlar ertesi gün silinir.
 */
export async function yetimFotograflariSil(): Promise<YetimTemizlikSonucu> {
  const supabase = createAdminClient();
  const { data: yollar, error } = await supabase.rpc("orphan_photo_objects", {
    p_older_than: "1 day",
  });
  if (error) throw new Error(`Yetim dosyalar listelenemedi: ${error.code} ${error.message}`);

  let silinen = 0;
  for (let i = 0; i < yollar.length; i += PARTI) {
    const { data, error: silmeHatasi } = await supabase.storage
      .from(KOVA)
      .remove(yollar.slice(i, i + PARTI));
    if (silmeHatasi) throw new Error(`Silme hatası: ${silmeHatasi.message}`);
    silinen += data.length;
  }
  return { bulunan: yollar.length, silinen };
}
