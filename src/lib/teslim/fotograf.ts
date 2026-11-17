/**
 * Teslim fotoğrafları: depo (bucket) adı, yol biçimi ve imzalı bağlantı süresi.
 * Yol: {öğrenci}/{teslim}/{dosya uuid}.jpg (veritabanındaki depo politikalarıyla aynı biçim).
 * Hem sunucu hem tarayıcı tarafında kullanılır.
 */

export const FOTOGRAF_KOVASI = "submission-photos";

/** İmzalı bağlantının geçerlilik süresi (saniye). Pencere her açıldığında yeniden üretilir. */
export const IMZA_SURESI = 10 * 60;

/** Sıkıştırma: uzun kenar ≤ 1600 px, JPEG ~%70 (CLAUDE.md). */
export const SIKISTIRMA = { uzunKenar: 1600, kalite: 0.7, enFazlaMB: 1 } as const;

export type Fotograf = {
  id: string;
  /** Kısa süreli imzalı bağlantı; üretilemediyse null */
  url: string | null;
  genislik: number | null;
  yukseklik: number | null;
};

const UUID = "[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}";
const YOL = new RegExp(`^(${UUID})/(${UUID})/${UUID}\\.jpg$`);

export const fotografYolu = (klasor: string, dosyaId: string) => `${klasor}/${dosyaId}.jpg`;

/** Yol beklenen biçimdeyse öğrenci ve teslim kimliği, değilse null. */
export function yoluCoz(yol: string): { ogrenciId: string; teslimId: string } | null {
  const m = YOL.exec(yol);
  return m ? { ogrenciId: m[1], teslimId: m[2] } : null;
}
