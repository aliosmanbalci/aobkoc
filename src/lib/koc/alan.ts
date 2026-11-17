/**
 * Öğrencinin alanı (SAY/EA/SÖZ/DİL). Alan 11. sınıfta seçilir: 9. ve 10. sınıfta isteğe bağlıdır
 * (boşsa profiles.field = null), 11, 12 ve mezunda zorunludur. Hem formlar hem Server Action'lar
 * bu kuralı kullanır.
 */
import { tr } from "@/lib/i18n/tr";
import type { Enums } from "@/lib/supabase/database.types";

export type Alan = Enums<"student_field">;

const ALAN_ISTEGE_BAGLI: ReadonlySet<string> = new Set(["9", "10"]);

/** Bilinmeyen veya seçilmemiş sınıfta güvenli taraf: zorunlu. */
export function alanZorunluMu(sinif: string | null | undefined): boolean {
  return !ALAN_ISTEGE_BAGLI.has(sinif ?? "");
}

/** Formdan gelen alanı sınıfa göre doğrular. Boş ve isteğe bağlıysa null döner. */
export function alanDogrula(sinif: string, alan: string): { alan: Alan | null; hata?: undefined } | { hata: string } {
  if (!alan) return alanZorunluMu(sinif) ? { hata: tr.koc.hatalar.alan } : { alan: null };
  if (!Object.hasOwn(tr.secenekler.alan, alan)) return { hata: tr.koc.hatalar.alan };
  return { alan: alan as Alan };
}
