import { tr } from "@/lib/i18n/tr";
import type { OgrenciGorevi } from "@/lib/plan/durum";
import type { Tarih } from "@/lib/tarih/hafta";
import { GorevListesi } from "./gorev-listesi";

/** "Bugün" ve tek gün ekranlarının ortak iskeleti: başlık, ilerleme, görevler, (bugün için) geride kalanlar. */
export function GunEkrani({
  baslik,
  tarihMetni,
  gezinti,
  gorevler,
  bugun,
  geride = [],
  bosMetin,
  ust,
  sag,
}: {
  baslik: string;
  tarihMetni: string;
  gezinti?: React.ReactNode;
  gorevler: OgrenciGorevi[];
  bugun: Tarih;
  geride?: OgrenciGorevi[];
  bosMetin: string;
  /** Başlığın altında gösterilecek içerik (ör. koçun yeni yorumları) */
  ust?: React.ReactNode;
  /** Başlığın sağında (ör. YKS geri sayımı) */
  sag?: React.ReactNode;
}) {
  return (
    <div className="grid gap-6">
      <header className="flex items-start justify-between gap-3">
        <div className="grid gap-0.5">
          <h1 className="text-2xl font-semibold tracking-tight">{baslik}</h1>
          <p className="text-muted-foreground">{tarihMetni}</p>
        </div>
        {sag}
      </header>

      {ust}

      {gezinti}

      <GorevListesi gorevler={gorevler} bugun={bugun} ilerlemeGoster bosMetin={bosMetin} />

      {geride.length > 0 && (
        <section aria-labelledby="geride-baslik" className="grid gap-3">
          <div className="grid gap-0.5">
            <h2 id="geride-baslik" className="text-lg font-semibold">
              {tr.ogrenci.bugun.gerideKalanlar}
            </h2>
            <p className="text-sm text-muted-foreground">{tr.ogrenci.bugun.gerideAciklama}</p>
          </div>
          <GorevListesi gorevler={geride} bugun={bugun} gunEtiketi />
        </section>
      )}
    </div>
  );
}
