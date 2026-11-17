import { CalendarX2, ChevronLeft, ChevronRight, Target } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { cn } from "cn";
import { GunDurumuRozeti } from "@/components/plan/durum-rozetleri";
import { DURUM_GORUNUMU } from "@/components/plan/gorev-gorunumu";
import { buttonVariants } from "@/components/ui/button";
import { Yukleniyor } from "@/components/yukleniyor";
import { rolGerekli } from "@/lib/auth/oturum";
import { tr } from "@/lib/i18n/tr";
import { gunDurumu, ilerleme } from "@/lib/plan/durum";
import { dersEtiketi } from "@/lib/plan/gorev";
import { gorevleriAl, haftaBaslangicGunu, haftaHedefleri } from "@/lib/ogrenci/veri";
import { gunAdi, gunAy, haftaAraligi } from "@/lib/tarih/bicim";
import { bugun, gunEkle, haftaBasi, haftaGunleri, tarihGecerli } from "@/lib/tarih/hafta";

export const metadata: Metadata = { title: tr.ogrenci.hafta.baslik };

/**
 * Öğrencinin haftası: başlangıç günü öğrenciye göre, 7 gün, her günün durumu ve haftalık hedefler.
 * Yalnızca yayınlanmış haftalar görünür (RLS). Koçun özel notu hiçbir koşulda okunmaz.
 */
export default function HaftaSayfasi({ searchParams }: PageProps<"/hafta">) {
  return (
    <Suspense fallback={<Yukleniyor />}>
      <Hafta searchParams={searchParams} />
    </Suspense>
  );
}

async function Hafta({ searchParams }: Pick<PageProps<"/hafta">, "searchParams">) {
  const ogrenci = await rolGerekli("student");
  const { hafta } = await searchParams;

  const bugunT = bugun();
  const baslangic = await haftaBaslangicGunu(ogrenci.id);
  const istenen = typeof hafta === "string" && tarihGecerli(hafta) ? hafta : bugunT;
  const basi = haftaBasi(istenen, baslangic);
  const buHafta = haftaBasi(bugunT, baslangic);

  const [gorevler, hedefler] = await Promise.all([
    gorevleriAl(ogrenci.id, basi, gunEkle(basi, 6)),
    haftaHedefleri(ogrenci.id, basi),
  ]);

  const kucukDugme = buttonVariants({ variant: "ghost", size: "sm", className: "h-9" });

  return (
    <div className="grid gap-6">
      <header className="grid gap-0.5">
        <h1 className="text-2xl font-semibold tracking-tight">{tr.ogrenci.hafta.baslik}</h1>
        <p className="text-muted-foreground">{haftaAraligi(basi)}</p>
      </header>

      <nav className="flex items-center justify-between gap-2">
        <Link href={`/hafta?hafta=${gunEkle(basi, -7)}`} className={kucukDugme}>
          <ChevronLeft aria-hidden />
          {tr.ogrenci.hafta.oncekiHafta}
        </Link>
        {basi !== buHafta && (
          <Link href="/hafta" className={kucukDugme}>
            {tr.ogrenci.hafta.buHafta}
          </Link>
        )}
        <Link href={`/hafta?hafta=${gunEkle(basi, 7)}`} className={kucukDugme}>
          {tr.ogrenci.hafta.sonrakiHafta}
          <ChevronRight aria-hidden />
        </Link>
      </nav>

      {hedefler.length > 0 && (
        <section aria-labelledby="hedefler-baslik" className="grid gap-2 rounded-xl border bg-card p-4">
          <h2 id="hedefler-baslik" className="flex items-center gap-2 font-semibold">
            <Target className="size-4" aria-hidden />
            {tr.ogrenci.hafta.hedefler}
          </h2>
          {hedefler.map((h, i) => (
            <p key={i} className="text-sm whitespace-pre-line">
              {h}
            </p>
          ))}
        </section>
      )}

      {gorevler.length === 0 ? (
        <p className="flex items-center gap-2 rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
          <CalendarX2 className="size-4 shrink-0" aria-hidden />
          {tr.ogrenci.hafta.planYok}
        </p>
      ) : (
        <ol className="grid gap-3">
          {haftaGunleri(basi).map((gun) => {
            const gunun = gorevler.filter((g) => g.date === gun);
            const { tamamlanan, toplam } = ilerleme(gunun);
            const buGun = gun === bugunT;
            return (
              <li key={gun}>
                <Link
                  href={buGun ? "/bugun" : `/gun/${gun}`}
                  className={cn(
                    "grid gap-2 rounded-xl border bg-card p-3 text-card-foreground outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50",
                    buGun && "border-primary ring-1 ring-primary",
                  )}
                >
                  <span className="flex flex-wrap items-center justify-between gap-2">
                    <span className="flex items-baseline gap-2">
                      <span className="font-semibold">{gunAdi(gun)}</span>
                      <span className="text-sm text-muted-foreground">{gunAy(gun)}</span>
                      {buGun && (
                        <span className="rounded-full bg-primary px-2 py-0.5 text-xs font-medium text-primary-foreground">
                          {tr.tarih.bugun}
                        </span>
                      )}
                    </span>
                    <GunDurumuRozeti
                      durum={gunDurumu(gunun.map((g) => g.status), gun, bugunT)}
                      sayi={toplam ? tr.ogrenci.hafta.gorevSayisi(tamamlanan, toplam) : undefined}
                    />
                  </span>
                  {gunun.length > 0 && (
                    <ul className="grid gap-1">
                      {gunun.map((g) => {
                        const d = DURUM_GORUNUMU[g.status];
                        return (
                          <li key={g.id} className="flex min-w-0 items-center gap-2 text-sm">
                            <d.simge className={cn("size-4 shrink-0", d.yazi)} aria-hidden />
                            <span className="sr-only">{tr.secenekler.gorevDurumu[g.status]}:</span>
                            <span className="truncate">
                              <span className="font-medium">{dersEtiketi(g)}</span>
                              <span className="text-muted-foreground"> – {g.description}</span>
                            </span>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
