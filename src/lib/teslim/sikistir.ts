/**
 * Tarayıcıda fotoğraf sıkıştırma (browser-image-compression): uzun kenar ≤ 1600 px, JPEG ~%70.
 * Fotoğraf her zaman yeniden çizildiği için EXIF (konum vb.) bilgileri silinir; yön (orientation) korunur.
 *
 * Worker betiği kütüphanenin varsayılanı olan CDN'den değil, kendi sitemizden yüklenir
 * (public/kutuphane, kurallar.test.ts kopyanın paketle aynı olduğunu denetler).
 *
 * iPhone: Safari galeriden seçilen HEIC fotoğrafı JPEG'e çevirerek verir. Tarayıcının açamadığı biçimlerde
 * (ör. Android/Windows'ta HEIC) DesteklenmeyenBicim fırlatılır.
 */
import imageCompression from "browser-image-compression";
import { SIKISTIRMA } from "./fotograf";

export class DesteklenmeyenBicim extends Error {}

export type Sikistirilmis = { blob: Blob; genislik: number; yukseklik: number };

export async function sikistir(dosya: File, ilerleme: (yuzde: number) => void): Promise<Sikistirilmis> {
  let blob: Blob;
  try {
    blob = await imageCompression(dosya, {
      maxWidthOrHeight: SIKISTIRMA.uzunKenar,
      initialQuality: SIKISTIRMA.kalite,
      maxSizeMB: SIKISTIRMA.enFazlaMB,
      fileType: "image/jpeg",
      useWebWorker: true,
      libURL: "/kutuphane/browser-image-compression.js",
      onProgress: ilerleme,
    });
  } catch {
    throw new DesteklenmeyenBicim();
  }
  if (blob.type !== "image/jpeg") throw new DesteklenmeyenBicim();

  const boyut = await boyutAl(blob);
  return { blob, ...boyut };
}

async function boyutAl(blob: Blob): Promise<{ genislik: number; yukseklik: number }> {
  try {
    const bmp = await createImageBitmap(blob);
    const sonuc = { genislik: bmp.width, yukseklik: bmp.height };
    bmp.close();
    return sonuc;
  } catch {
    throw new DesteklenmeyenBicim();
  }
}
