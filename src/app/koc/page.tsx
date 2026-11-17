import { CircleAlert, ClipboardCheck, UserPlus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { AnaEkranKarti } from "@/components/pwa/ana-ekran";
import { Yukleniyor } from "@/components/yukleniyor";
import { rolGerekli } from "@/lib/auth/oturum";
import { tr } from "@/lib/i18n/tr";
import { panelVerisi } from "@/lib/koc/veri";
import { anMetni } from "@/lib/tarih/bicim";
import { bugun } from "@/lib/tarih/hafta";
import { sayiYaz } from "@/lib/teslim/kurallar";
import { PanelListesi, type PanelKarti } from "./panel-listesi";
import { SilindiBildirimi } from "./silindi-bildirimi";
import { SinavTarihiKarti } from "./sinav-tarihi-karti";

export const metadata: Metadata = { title: tr.koc.baslik };

export default function KocSayfasi() {
  return (
    <div className="mx-auto grid w-full max-w-6xl gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{tr.koc.baslik}</h1>
        <Link href="/koc/ogrenci-ekle" className={buttonVariants({ className: "h-10" })}>
          <UserPlus aria-hidden />
          {tr.koc.ogrenciEkle}
        </Link>
      </div>
      <Suspense>
        <SilindiBildirimi />
      </Suspense>
      <AnaEkranKarti />
      <Suspense fallback={<Yukleniyor />}>
        <Panel />
      </Suspense>
    </div>
  );
}

/**
 * Koç paneli: en üstte "Geride kalanlar", sonra inceleme özeti, arama ve öğrenci kartları.
 * Arşivdeki öğrenciler varsayılan olarak gizlidir ve hiçbir listede/sayaçta sayılmaz.
 */
async function Panel() {
  const koc = await rolGerekli("coach");
  const bugunT = bugun();
  const ogrenciler = await panelVerisi(koc.id, bugunT);

  if (!ogrenciler.length) {
    return <p className="text-muted-foreground">{tr.koc.bos}</p>;
  }

  const aktifler = ogrenciler.filter((o) => !o.arsiv);
  const geride = aktifler.filter((o) => o.sonGunler.geride);
  const bekleyen = aktifler.reduce((t, o) => t + o.bekleyenInceleme, 0);
  const simdi = new Date();

  // Zaman metinleri sunucuda üretilir (tarayıcıyla saat farkı ekranı bozmasın).
  const kartlar: PanelKarti[] = ogrenciler.map((o) => ({
    ...o,
    sonGirisMetni: o.sonGiris ? anMetni(o.sonGiris, simdi) : null,
    sonIslemMetni: o.sonIslem ? anMetni(o.sonIslem, simdi) : null,
  }));

  return (
    <div className="grid gap-6">
      <section
        aria-labelledby="geride-baslik"
        className={
          geride.length
            ? "grid gap-3 rounded-xl border border-red-300 bg-red-50/60 p-4 dark:border-red-900 dark:bg-red-950/30"
            : "grid gap-1 rounded-xl border p-4"
        }
      >
        <h2 id="geride-baslik" className="flex items-center gap-2 font-semibold">
          <CircleAlert className={geride.length ? "size-4 text-red-700 dark:text-red-400" : "size-4"} aria-hidden />
          {tr.koc.panel.gerideBaslik}
          {geride.length > 0 && <span className="tabular-nums">({geride.length})</span>}
        </h2>
        <p className="text-xs text-muted-foreground">{tr.koc.panel.gerideAciklama}</p>
        {geride.length === 0 ? (
          <p className="text-sm">{tr.koc.panel.gerideYok}</p>
        ) : (
          <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {geride.map((o) => (
              <li key={o.id}>
                <Link
                  href={`/koc/ogrenci/${o.id}`}
                  className="grid gap-0.5 rounded-lg border border-red-200 bg-background p-3 outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50 dark:border-red-900"
                >
                  <span className="font-medium">{o.ad}</span>
                  <span className="text-sm text-red-800 tabular-nums dark:text-red-300">
                    {tr.koc.panel.gerideSatir(sayiYaz(o.sonGunler.puan), o.sonGunler.toplam)}
                  </span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
        <p className="flex items-center gap-2 text-sm font-medium">
          <ClipboardCheck className="size-4" aria-hidden />
          {tr.koc.panel.incelemeBekleyen(bekleyen)}
        </p>
        {bekleyen > 0 && (
          <Link href="/koc/inceleme" className={buttonVariants({ size: "sm", className: "h-9" })}>
            {tr.koc.panel.kuyrugaGit}
          </Link>
        )}
      </div>

      <SinavTarihiKarti tarihler={aktifler.map((o) => o.sinavTarihi)} />

      <PanelListesi kartlar={kartlar} />
    </div>
  );
}
