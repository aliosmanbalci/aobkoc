import { sinavaKalanGun, type Tarih } from "./hafta";

/**
 * "Bugün" başlığındaki YKS geri sayımı. YKS iki gün sürer (Cumartesi TYT, Pazar AYT/YDT); `exam_date` ilk gündür.
 *  - tarih yok: hiçbir şey gösterilmez (tarihi koç girer)
 *  - 2+ gün kala: "YKS'ye N gün"
 *  - 1 gün kala: "YKS yarın"
 *  - sınav günü ve ertesi gün: "Sınav zamanı, başarılar!"
 *  - daha sonrası: hiçbir şey (koç gelecek yılın tarihini girince yeniden görünür)
 */
export type GeriSayim = { tur: "gun"; gun: number } | { tur: "yarin" } | { tur: "sinav" } | null;

export function geriSayim(sinav: Tarih | null, bugunT: Tarih): GeriSayim {
  if (!sinav) return null;
  const kalan = sinavaKalanGun(sinav, bugunT);
  if (kalan >= 2) return { tur: "gun", gun: kalan };
  if (kalan === 1) return { tur: "yarin" };
  if (kalan >= -1) return { tur: "sinav" };
  return null;
}
