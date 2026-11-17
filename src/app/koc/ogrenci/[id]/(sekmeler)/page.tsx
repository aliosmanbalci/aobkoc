import { Camera, ChevronLeft, ChevronRight, MessageSquare, RotateCcw, Target } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { cn } from "cn";
import { DurumRozeti, GunDurumuRozeti } from "@/components/plan/durum-rozetleri";
import { INCELEME_SIMGESI } from "@/components/plan/gorev-gorunumu";
import { HaftaDurumuRozeti } from "@/components/plan/hafta-durumu-rozeti";
import { buttonVariants } from "@/components/ui/button";
import { Yukleniyor } from "@/components/yukleniyor";
import { rolGerekli } from "@/lib/auth/oturum";
import { tr } from "@/lib/i18n/tr";
import { haftaBasiBul, haftaGorevleri, ogrenciProfili } from "@/lib/koc/veri";
import { gunDurumu, ilerleme } from "@/lib/plan/durum";
import { dersEtiketi, siraliGorevler, uuidGecerli } from "@/lib/plan/gorev";
import { createClient } from "@/lib/supabase/server";
import { gunAdi, gunAy, haftaAraligi } from "@/lib/tarih/bicim";
import { bugun, gunEkle, haftaGunleri, tarihGecerli } from "@/lib/tarih/hafta";
import { ozetParcalari } from "@/lib/teslim/kurallar";

export const metadata: Metadata = { title: tr.ogrenciDetay.sekmeler.buHafta };

export default function BuHaftaSayfasi({ params, searchParams }: PageProps<"/koc/ogrenci/[id]">) {
  return (
    <Suspense fallback={<Yukleniyor />}>
      <BuHafta params={params} searchParams={searchParams} />
    </Suspense>
  );
}

/**
 * Öğrencinin bir haftası (varsayılan: bu hafta): 7 gün, görevlerin durumu, teslim özeti, inceleme sonucu ve
 * yeni yorumlar. Göreve dokununca inceleme ekranı açılır. Taslak görevler de görünür (öğrenci görmez);
 * yüzdeler yalnızca yayınlanmış görevleri sayar.
 */
async function BuHafta({ params, searchParams }: Pick<PageProps<"/koc/ogrenci/[id]">, "params" | "searchParams">) {
  const koc = await rolGerekli("coach");
  const { id } = await params;
  const { hafta } = await searchParams;
  if (!uuidGecerli(id)) notFound();
  const o = await ogrenciProfili(koc.id, id);
  if (!o) notFound();

  const bugunT = bugun();
  const istenen = typeof hafta === "string" && tarihGecerli(hafta) ? hafta : bugunT;
  const basi = await haftaBasiBul(await createClient(), id, istenen, o.week_start_day);
  const { gorevler, durum, hedefler } = await haftaGorevleri(koc.id, id, basi);
  const sirali = siraliGorevler(gorevler);
  const yayindakiler = sirali.filter((g) => g.yayinda);
  const { tamamlanan, toplam, yuzde } = ilerleme(yayindakiler);
  const buHafta = basi <= bugunT && bugunT <= gunEkle(basi, 6);
  const kucuk = buttonVariants({ variant: "ghost", size: "sm", className: "h-9" });

  return (
    <div className="grid gap-4">
      <nav className="flex flex-wrap items-center justify-between gap-2">
        <Link href={`/koc/ogrenci/${id}?hafta=${gunEkle(basi, -7)}`} className={kucuk}>
          <ChevronLeft aria-hidden />
          {tr.plan.oncekiHafta}
        </Link>
        <span className="flex flex-wrap items-center gap-2 text-sm font-medium">
          {haftaAraligi(basi)}
          <HaftaDurumuRozeti durum={durum} />
        </span>
        <span className="flex items-center gap-1">
          {!buHafta && (
            <Link href={`/koc/ogrenci/${id}`} className={kucuk}>
              {tr.plan.buHafta}
            </Link>
          )}
          <Link href={`/koc/ogrenci/${id}?hafta=${gunEkle(basi, 7)}`} className={kucuk}>
            {tr.plan.sonrakiHafta}
            <ChevronRight aria-hidden />
          </Link>
        </span>
      </nav>

      {toplam > 0 && (
        <div className="grid gap-1.5">
          <div
            role="progressbar"
            aria-label={tr.koc.panel.hafta}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-valuenow={yuzde}
            className="h-2.5 overflow-hidden rounded-full bg-muted"
          >
            <div className="h-full rounded-full bg-green-600 dark:bg-green-500" style={{ width: `${yuzde}%` }} />
          </div>
          <p className="text-sm text-muted-foreground tabular-nums">{tr.ogrenciDetay.ilerleme(tamamlanan, toplam, yuzde)}</p>
        </div>
      )}
      {durum === "draft" && <p className="rounded-lg bg-muted p-3 text-sm">{tr.ogrenciDetay.taslakBilgisi}</p>}

      {hedefler?.trim() && (
        <section className="grid gap-1 rounded-xl border border-sky-300 bg-sky-50/60 p-3 dark:border-sky-800 dark:bg-sky-950/30">
          <h2 className="flex items-center gap-2 text-sm font-semibold">
            <Target className="size-4" aria-hidden />
            {tr.plan.notlar.hedefBaslik}
          </h2>
          <p className="text-sm whitespace-pre-line">{hedefler}</p>
        </section>
      )}

      {sirali.length === 0 ? (
        <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">{tr.ogrenciDetay.planYok}</p>
      ) : (
        <ol className="grid gap-3 lg:grid-cols-2">
          {haftaGunleri(basi).map((gun) => {
            const gunun = sirali.filter((g) => g.date === gun);
            const yayinda = gunun.filter((g) => g.yayinda);
            const sayi = ilerleme(yayinda);
            return (
              <li key={gun} className={cn("grid content-start gap-2 rounded-xl border p-3", gun === bugunT && "border-primary ring-1 ring-primary")}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="flex items-baseline gap-2">
                    <span className="font-semibold">{gunAdi(gun)}</span>
                    <span className="text-sm text-muted-foreground">{gunAy(gun)}</span>
                  </span>
                  <GunDurumuRozeti
                    durum={gunDurumu(yayinda.map((g) => g.status), gun, bugunT)}
                    sayi={sayi.toplam ? tr.ogrenci.hafta.gorevSayisi(sayi.tamamlanan, sayi.toplam) : undefined}
                  />
                </div>
                {gunun.length > 0 && (
                  <ul className="grid gap-1.5">
                    {gunun.map((g) => {
                      const IncelemeSimgesi = g.review_status ? INCELEME_SIMGESI[g.review_status] : null;
                      const ozet = ozetParcalari(g.teslim);
                      return (
                        <li key={g.id}>
                          <Link
                            href={`/koc/inceleme/${g.id}`}
                            className="grid gap-1 rounded-lg border bg-card p-2 text-sm outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
                          >
                            <span className="flex flex-wrap items-start justify-between gap-2">
                              <span className="min-w-0">
                                <span className="font-medium">{dersEtiketi(g)}</span>
                                <span className="text-muted-foreground"> – {g.description}</span>
                              </span>
                              <DurumRozeti durum={g.status} />
                            </span>
                            <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
                              {!g.yayinda && <span className="font-medium">{tr.ogrenciDetay.taslak}</span>}
                              {g.review_status && IncelemeSimgesi && (
                                <span className="inline-flex items-center gap-1 font-medium text-foreground">
                                  <IncelemeSimgesi className="size-3.5" aria-hidden />
                                  {tr.secenekler.incelemeDurumu[g.review_status]}
                                </span>
                              )}
                              {g.repeated_from && (
                                <span className="inline-flex items-center gap-1">
                                  <RotateCcw className="size-3.5" aria-hidden />
                                  {tr.inceleme.tekrarGorevi}
                                </span>
                              )}
                              {ozet.map((p) => (
                                <span key={p} className="text-foreground">
                                  {p}
                                </span>
                              ))}
                              {!!g.teslim?.fotografSayisi && (
                                <span className="inline-flex items-center gap-1">
                                  <Camera className="size-3.5" aria-hidden />
                                  {g.teslim.fotografSayisi}
                                </span>
                              )}
                              {g.okunmamisYorum > 0 && (
                                <span className="inline-flex items-center gap-1 font-medium text-violet-700 dark:text-violet-300">
                                  <MessageSquare className="size-3.5" aria-hidden />
                                  {tr.koc.panel.okunmamisYorum(g.okunmamisYorum)}
                                </span>
                              )}
                            </span>
                            {g.neden && (
                              <span className="line-clamp-2 text-xs">
                                <span className="font-medium">{tr.ogrenci.neden.goster}</span> {g.neden}
                              </span>
                            )}
                          </Link>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
