import type { Metadata } from "next";
import { Suspense } from "react";
import { Yukleniyor } from "@/components/yukleniyor";
import { rolGerekli } from "@/lib/auth/oturum";
import { tr } from "@/lib/i18n/tr";
import { BildirimKarti } from "@/components/bildirim/bildirim";
import { AnaEkranKarti } from "@/components/pwa/ana-ekran";
import { gorevleriAl, okunmamisYorumlar, sinavTarihi } from "@/lib/ogrenci/veri";
import { gunAdi, gunAy } from "@/lib/tarih/bicim";
import { bugun, gunEkle, KILIT_GUN } from "@/lib/tarih/hafta";
import { YksGeriSayimi } from "../geri-sayim";
import { GunEkrani } from "../gun-ekrani";
import { YeniYorumBandi } from "../yorum-penceresi";

export const metadata: Metadata = { title: tr.ogrenci.bugun.baslik };

/** Öğrencinin açılış ekranı: bugünün görevleri ve kilitlenmemiş, hâlâ bekleyen geçmiş görevler. */
export default function BugunSayfasi() {
  return (
    <Suspense fallback={<Yukleniyor />}>
      <Bugun />
    </Suspense>
  );
}

async function Bugun() {
  const ogrenci = await rolGerekli("student");
  // "Bugün" Türkiye saatine göre.
  const bugunT = bugun();
  const [gorevler, yorumlar, sinav] = await Promise.all([
    gorevleriAl(ogrenci.id, gunEkle(bugunT, -KILIT_GUN), bugunT),
    okunmamisYorumlar(ogrenci.id),
    sinavTarihi(ogrenci.id),
  ]);

  return (
    <GunEkrani
      baslik={tr.ogrenci.bugun.baslik}
      tarihMetni={`${gunAy(bugunT)} ${gunAdi(bugunT)}`}
      bugun={bugunT}
      gorevler={gorevler.filter((g) => g.date === bugunT)}
      geride={gorevler.filter((g) => g.date !== bugunT && g.status === "bekliyor")}
      bosMetin={tr.ogrenci.bugun.gorevYok}
      sag={<YksGeriSayimi sinav={sinav} bugun={bugunT} />}
      ust={
        <>
          <YeniYorumBandi gorevler={yorumlar} />
          <AnaEkranKarti />
          {/* Ana ekran kartı çıkıyorsa bu kart gösterilmez (iki kart aynı anda çıkmaz). */}
          <BildirimKarti />
        </>
      }
    />
  );
}
