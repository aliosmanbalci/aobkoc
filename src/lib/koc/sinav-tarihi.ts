import type { Tarih } from "@/lib/tarih/hafta";

/**
 * Koç panelindeki "YKS tarihi": aktif (arşivde olmayan) öğrencilerin sınav tarihleri.
 * `ortak`: hepsinde aynı tarih varsa o tarih; `bos`: tarihi girilmemiş öğrenci sayısı.
 */
export function sinavTarihiOzeti(tarihler: (Tarih | null)[]): { toplam: number; bos: number; ortak: Tarih | null } {
  const dolu = tarihler.filter((t): t is Tarih => !!t);
  const farkli = new Set(dolu);
  return {
    toplam: tarihler.length,
    bos: tarihler.length - dolu.length,
    ortak: farkli.size === 1 && dolu.length === tarihler.length ? dolu[0] : null,
  };
}

/**
 * Seçilen tarih tüm aktif öğrencilere uygulanırsa: kaçının tarihi boş (sorusuz yazılır), kaçının farklı bir tarihi var
 * (üzerine yazmadan önce sorulur), kaçında zaten bu tarih var (değişmez).
 */
export function uygulamaPlani(tarihler: (Tarih | null)[], secilen: Tarih): { bos: number; farkli: number; ayni: number } {
  let bos = 0;
  let farkli = 0;
  let ayni = 0;
  for (const t of tarihler) {
    if (!t) bos++;
    else if (t === secilen) ayni++;
    else farkli++;
  }
  return { bos, farkli, ayni };
}

/** "bos": yalnızca tarihi girilmemiş öğrenciler; "hepsi": farklı tarihi olanların da üzerine yazılır. */
export type UygulamaKapsami = "bos" | "hepsi";
