/**
 * "Öğrenciyi sil" onayı: koçun yazdığı ad, öğrencinin adıyla eşleşiyor mu?
 * Baştaki/sondaki ve aradaki fazla boşluklar, büyük/küçük harf önemsenmez (Türkçe kurallarıyla: İ/i, I/ı).
 * Bunun dışında birebir eşleşme gerekir (yanlış öğrenciyi silmeyi önlemek için harfler gevşetilmez).
 */
export function adNormallestir(ad: string): string {
  return ad.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase("tr-TR");
}

export function adEslesiyor(yazilan: string, ad: string): boolean {
  const beklenen = adNormallestir(ad);
  return beklenen.length > 0 && adNormallestir(yazilan) === beklenen;
}
