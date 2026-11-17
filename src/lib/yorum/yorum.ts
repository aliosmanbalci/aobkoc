/**
 * Görev yorumları: ekrandaki tip ve kurallar (veritabanındaki comments kısıtlarıyla aynı).
 * Hem sunucu hem tarayıcı tarafında kullanılır.
 */
import { tr } from "@/lib/i18n/tr";

/** Yorumun en fazla uzunluğu (comments_uzunluk CHECK kısıtıyla aynı). */
export const YORUM_SINIRI = 1000;

export type Yorum = {
  id: string;
  metin: string;
  /** ISO zaman damgası */
  zaman: string;
  /** Karşı taraf okuduysa zamanı */
  okundu: string | null;
  /** Giriş yapan kullanıcının yorumu mu? */
  benim: boolean;
  yazar: string;
};

/** Yorum metni geçerli mi? Geçerliyse kırpılmış metin, değilse Türkçe hata. */
export function yorumOku(deger: unknown): { metin: string } | { hata: string } {
  const metin = typeof deger === "string" ? deger.trim() : "";
  if (!metin) return { hata: tr.yorum.hatalar.bos };
  if (metin.length > YORUM_SINIRI) return { hata: tr.yorum.hatalar.uzun };
  return { metin };
}

/** Yazan, yorumunu yalnızca karşı taraf okumadan silebilir (comments silme politikasıyla aynı). */
export const yorumSilinebilir = (y: Pick<Yorum, "benim" | "okundu">) => y.benim && y.okundu === null;
