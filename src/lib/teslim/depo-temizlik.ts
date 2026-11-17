import "server-only";
import type { createAdminClient } from "@/lib/supabase/admin";

type Admin = ReturnType<typeof createAdminClient>;

const KOVA = "submission-photos";
const SAYFA = 1000; // listeleme sayfası
const PARTI = 100; // tek istekte silinen dosya

/**
 * Depodaki bir klasörün altındaki TÜM dosyaların yolları (alt klasörler dahil, sayfa sayfa).
 * Storage API klasörleri `id: null` olarak döndürür; onların içine de inilir. Hata olursa fırlatır.
 */
export async function klasordekiDosyalar(admin: Admin, klasor: string): Promise<string[]> {
  const dosyalar: string[] = [];
  const bakilacak = [klasor];
  while (bakilacak.length) {
    const yol = bakilacak.pop()!;
    for (let offset = 0; ; offset += SAYFA) {
      const { data, error } = await admin.storage
        .from(KOVA)
        .list(yol, { limit: SAYFA, offset, sortBy: { column: "name", order: "asc" } });
      if (error) throw error;
      for (const o of data) {
        const tam = `${yol}/${o.name}`;
        if (o.id === null) bakilacak.push(tam);
        else dosyalar.push(tam);
      }
      if (data.length < SAYFA) break;
    }
  }
  return dosyalar;
}

/**
 * Klasörü tamamen siler (önce hepsini listeler, sonra 100'erli partilerle siler). Silinen dosya sayısını döndürür.
 * Yalnızca yetki kontrolünden SONRA, admin istemcisiyle çağrılır. Bir parti silinemezse fırlatır; tekrar
 * çağrılabilir (silinmiş dosyalar listede çıkmaz).
 */
export async function klasoruSil(admin: Admin, klasor: string): Promise<number> {
  const dosyalar = await klasordekiDosyalar(admin, klasor);
  let silinen = 0;
  for (let i = 0; i < dosyalar.length; i += PARTI) {
    const { data, error } = await admin.storage.from(KOVA).remove(dosyalar.slice(i, i + PARTI));
    if (error) throw error;
    silinen += data.length;
  }
  return silinen;
}
