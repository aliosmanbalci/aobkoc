"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { tr } from "@/lib/i18n/tr";
import { yeniKimlik } from "@/lib/kimlik";
import { mesgulIsaretle } from "@/lib/pwa/mesgul";
import { createClient } from "@/lib/supabase/client";
import { requireSupabaseEnv } from "@/lib/supabase/env";
import { fotografYolu } from "@/lib/teslim/fotograf";
import { FOTOGRAF_SINIRI } from "@/lib/teslim/kurallar";
import { DesteklenmeyenBicim, sikistir, type Sikistirilmis } from "@/lib/teslim/sikistir";
import { depoyaYukle, YuklemeHatasi } from "@/lib/teslim/yukle";
import { bosTeslimiTemizle, fotografKaydet, teslimAc } from "./eylemler";

export type YuklemeAsamasi = "sirada" | "sikistiriliyor" | "yukleniyor" | "kaydediliyor" | "hata";

export type YuklemeOgesi = {
  id: string;
  dosya: File;
  asama: YuklemeAsamasi;
  /** 0–100 */
  yuzde: number;
  hata?: string;
  /** Sıkıştırılmış hâli; "Tekrar dene"de yeniden sıkıştırılmaz. */
  hazir?: Sikistirilmis;
};

export type FotografYukleme = ReturnType<typeof useFotografYukleme>;

/**
 * Bir görevin fotoğraf yükleme kuyruğu. Fotoğraflar sırayla işlenir:
 *   sıkıştır → teslim satırını aç → depoya yükle (ilerlemeli, geçici hatada yeniden dener) → kaydı aç.
 * Başarısız olan fotoğraf, sıkıştırılmış hâliyle "Tekrar dene" için kuyrukta kalır.
 * Her başarılı yüklemede `surum` artar (fotoğraf listesi yeniden okunur).
 */
export function useFotografYukleme(gorevId: string) {
  const [kuyruk, setKuyruk] = useState<YuklemeOgesi[]>([]);
  const [surum, setSurum] = useState(0);
  const [uyari, setUyari] = useState<string>();
  const kuyrukRef = useRef<YuklemeOgesi[]>([]);
  const calisiyor = useRef(false);

  const yaz = useCallback((yeni: YuklemeOgesi[]) => {
    kuyrukRef.current = yeni;
    setKuyruk(yeni);
  }, []);
  const guncelle = useCallback(
    (id: string, d: Partial<YuklemeOgesi>) => yaz(kuyrukRef.current.map((o) => (o.id === id ? { ...o, ...d } : o))),
    [yaz],
  );

  const tekYukle = useCallback(
    async (oge: YuklemeOgesi) => {
      let kaydaGecti = false;
      try {
        let hazir = oge.hazir;
        if (!hazir) {
          guncelle(oge.id, { asama: "sikistiriliyor", yuzde: 0, hata: undefined });
          hazir = await sikistir(oge.dosya, (y) => guncelle(oge.id, { yuzde: Math.round(y) }));
          guncelle(oge.id, { hazir });
        }

        guncelle(oge.id, { asama: "yukleniyor", yuzde: 0, hata: undefined });
        const acilis = await teslimAc(gorevId);
        if (!acilis.klasor) throw new Mesaj(acilis.hata ?? tr.ogrenci.fotograf.hatalar.genel);

        const { url, key } = requireSupabaseEnv();
        const { data } = await createClient().auth.getSession();
        if (!data.session) throw new Mesaj(tr.ogrenci.fotograf.hatalar.yetki);

        const yol = fotografYolu(acilis.klasor, yeniKimlik());
        await depoyaYukle({
          supabaseUrl: url,
          anahtar: key,
          erisimAnahtari: data.session.access_token,
          yol,
          blob: hazir.blob,
          ilerleme: (oran) => guncelle(oge.id, { yuzde: Math.round(oran * 100) }),
        });

        kaydaGecti = true;
        guncelle(oge.id, { asama: "kaydediliyor", yuzde: 100 });
        const kayit = await fotografKaydet(gorevId, yol, hazir.genislik, hazir.yukseklik);
        if (kayit.hata) throw new Mesaj(kayit.hata);

        yaz(kuyrukRef.current.filter((o) => o.id !== oge.id));
        setSurum((s) => s + 1);
      } catch (e) {
        guncelle(oge.id, { asama: "hata", hata: hataMesaji(e) });
        // Depoya hiç ulaşmadıysa teslim satırı boş kalmış olabilir (fotoğrafKaydet kendi hatasında temizler).
        if (!kaydaGecti) await bosTeslimiTemizle(gorevId).catch(() => {});
      }
    },
    [gorevId, guncelle, yaz],
  );

  const isle = useCallback(async () => {
    if (calisiyor.current) return;
    calisiyor.current = true;
    try {
      for (;;) {
        const oge = kuyrukRef.current.find((o) => o.asama === "sirada");
        if (!oge) break;
        await tekYukle(oge);
      }
    } finally {
      calisiyor.current = false;
    }
  }, [tekYukle]);

  /** Seçilen dosyaları kuyruğa ekler; 10 fotoğraf sınırını aşanlar alınmaz. */
  const ekle = useCallback(
    (dosyalar: File[], mevcutSayi: number) => {
      const bos = FOTOGRAF_SINIRI - mevcutSayi - kuyrukRef.current.length;
      if (bos <= 0) {
        setUyari(tr.ogrenci.fotograf.sinir(FOTOGRAF_SINIRI));
        return;
      }
      const alinan = dosyalar.slice(0, bos);
      setUyari(alinan.length < dosyalar.length ? tr.ogrenci.fotograf.fazlaSecildi(alinan.length) : undefined);
      yaz([
        ...kuyrukRef.current,
        ...alinan.map((dosya) => ({ id: yeniKimlik(), dosya, asama: "sirada" as const, yuzde: 0 })),
      ]);
      void isle();
    },
    [isle, yaz],
  );

  const tekrarDene = useCallback(
    (id: string) => {
      guncelle(id, { asama: "sirada", yuzde: 0, hata: undefined });
      void isle();
    },
    [guncelle, isle],
  );

  const kaldir = useCallback((id: string) => yaz(kuyrukRef.current.filter((o) => o.id !== id)), [yaz]);

  /** Fotoğraf silindi vb.: listeyi yeniden okut. */
  const yenile = useCallback(() => setSurum((s) => s + 1), []);

  const devamEdiyor = kuyruk.some((o) => o.asama !== "hata");
  // Yükleme sürerken uygulama ön plana dönünce sayfa kendiliğinden yenilenmez (src/lib/pwa/mesgul.ts).
  useEffect(() => {
    const anahtar = `fotograf-${gorevId}`;
    mesgulIsaretle(anahtar, devamEdiyor);
    return () => mesgulIsaretle(anahtar, false);
  }, [gorevId, devamEdiyor]);

  return { kuyruk, surum, uyari, ekle, tekrarDene, kaldir, yenile, devamEdiyor };
}

/** Kullanıcıya olduğu gibi gösterilecek (Türkçe) hata. */
class Mesaj extends Error {}

function hataMesaji(e: unknown): string {
  const h = tr.ogrenci.fotograf.hatalar;
  if (e instanceof DesteklenmeyenBicim) return h.bicim;
  if (e instanceof YuklemeHatasi) return h[e.tur];
  if (e instanceof Mesaj) return e.message;
  // Server Action isteği ağ hatasıyla düştü ("Failed to fetch" vb.)
  if (e instanceof TypeError) return h.baglanti;
  return h.genel;
}
