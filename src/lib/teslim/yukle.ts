/**
 * Fotoğrafı tarayıcıdan doğrudan Supabase Storage'a yükler (öğrencinin oturumuyla, RLS altında).
 * supabase-js'in upload'u ilerleme bildirmediği için XMLHttpRequest kullanılır.
 *
 * Geçici hatalar (bağlantı, zaman aşımı, 5xx) birkaç kez yeniden denenir. Önceki deneme aslında
 * başarılı olup yanıtı kaybolduysa sunucu "zaten var" (409) der; bu da başarı sayılır.
 */
import { FOTOGRAF_KOVASI } from "./fotograf";

export type YuklemeHataTuru = "baglanti" | "buyuk" | "yetki" | "genel";

export class YuklemeHatasi extends Error {
  constructor(
    readonly tur: YuklemeHataTuru,
    /** Yeniden denemek işe yarar mı? */
    readonly gecici: boolean,
  ) {
    super(tur);
  }
}

const ZAMAN_ASIMI = 60_000;
const BEKLEMELER = [1_000, 3_000];

type Istek = {
  supabaseUrl: string;
  anahtar: string;
  erisimAnahtari: string;
  yol: string;
  blob: Blob;
  ilerleme: (oran: number) => void;
};

function birKez({ supabaseUrl, anahtar, erisimAnahtari, yol, blob, ilerleme }: Istek): Promise<void> {
  return new Promise((coz, reddet) => {
    const xhr = new XMLHttpRequest();
    xhr.open("POST", `${supabaseUrl}/storage/v1/object/${FOTOGRAF_KOVASI}/${yol}`);
    xhr.timeout = ZAMAN_ASIMI;
    xhr.setRequestHeader("authorization", `Bearer ${erisimAnahtari}`);
    xhr.setRequestHeader("apikey", anahtar);
    xhr.setRequestHeader("content-type", "image/jpeg");
    xhr.setRequestHeader("cache-control", "max-age=3600");
    xhr.setRequestHeader("x-upsert", "false");

    xhr.upload.onprogress = (e) => {
      if (e.lengthComputable) ilerleme(e.loaded / e.total);
    };
    xhr.onload = () => {
      const s = xhr.status;
      const govde = xhr.responseText ?? "";
      if (s >= 200 && s < 300) return coz();
      // Storage, RLS ve boyut hatalarını 400 + gövdede asıl kodla da döndürebilir.
      if (s === 409 || /"statusCode":"409"|Duplicate/i.test(govde)) return coz();
      if (s === 413 || /"statusCode":"413"|maximum allowed size/i.test(govde)) return reddet(new YuklemeHatasi("buyuk", false));
      if (s === 401 || s === 403 || /"statusCode":"40[13]"|row-level security|Unauthorized/i.test(govde)) {
        return reddet(new YuklemeHatasi("yetki", false));
      }
      if (s >= 500 || s === 0) return reddet(new YuklemeHatasi("baglanti", true));
      reddet(new YuklemeHatasi("genel", false));
    };
    xhr.onerror = () => reddet(new YuklemeHatasi("baglanti", true));
    xhr.ontimeout = () => reddet(new YuklemeHatasi("baglanti", true));
    xhr.send(blob);
  });
}

export async function depoyaYukle(istek: Istek): Promise<void> {
  for (let deneme = 0; ; deneme++) {
    try {
      return await birKez(istek);
    } catch (e) {
      const h = e instanceof YuklemeHatasi ? e : new YuklemeHatasi("genel", false);
      if (!h.gecici || deneme >= BEKLEMELER.length) throw h;
      istek.ilerleme(0);
      await new Promise((r) => setTimeout(r, BEKLEMELER[deneme]));
    }
  }
}
