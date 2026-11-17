import { ArrowLeft, BookMarked, Camera, ChevronLeft, ChevronRight, RotateCcw, Target, UserRound } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { DurumRozeti } from "@/components/plan/durum-rozetleri";
import { INCELEME_SIMGESI, TUR_SIMGESI } from "@/components/plan/gorev-gorunumu";
import { FotografGalerisi } from "@/components/teslim/fotograf-gosterici";
import { buttonVariants } from "@/components/ui/button";
import { YorumBolumu } from "@/components/yorum/yorum-bolumu";
import { Yukleniyor } from "@/components/yukleniyor";
import { rolGerekli } from "@/lib/auth/oturum";
import { tr } from "@/lib/i18n/tr";
import { incelemeAdresi, kuyrukAdresi, kuyrukFiltresiOku } from "@/lib/koc/kuyruk";
import { incelemeGorevi, incelemeKuyrugu, kopyaGunleri } from "@/lib/koc/veri";
import { dersEtiketi, uuidGecerli } from "@/lib/plan/gorev";
import { gunAdi, gunAy, kisaGunAy } from "@/lib/tarih/bicim";
import { bugun } from "@/lib/tarih/hafta";
import { gorevFotograflari } from "@/lib/teslim/fotograf-veri";
import { sayiYaz } from "@/lib/teslim/kurallar";
import { IncelemePaneli } from "./inceleme-paneli";

export const metadata: Metadata = { title: tr.inceleme.baslik };

export default function IncelemeEkrani({ params, searchParams }: PageProps<"/koc/inceleme/[gorev]">) {
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-5">
      <Suspense fallback={<Yukleniyor />}>
        <Inceleme params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

/**
 * Tek teslimin incelemesi: görev bilgisi, öğrencinin girdikleri, fotoğraflar (10 dk'lık imzalı bağlantı,
 * büyütme, ileri/geri), yorumlar ve Onayla / Tekrar et. Kuyruktaki sıra ve süzgeç adresten gelir.
 * Koç fotoğraf ekleyemez/silemez; koçun özel notu bu ekranda yoktur.
 */
async function Inceleme({ params, searchParams }: Pick<PageProps<"/koc/inceleme/[gorev]">, "params" | "searchParams">) {
  const koc = await rolGerekli("coach");
  const { gorev: gorevId } = await params;
  if (!uuidGecerli(gorevId)) notFound();
  const filtre = kuyrukFiltresiOku(await searchParams);
  const bugunT = bugun();

  const [g, kuyruk, fotograflar] = await Promise.all([
    incelemeGorevi(koc.id, gorevId),
    incelemeKuyrugu(koc.id, filtre),
    gorevFotograflari(gorevId),
  ]);
  if (!g) notFound();
  const gunler = g.status !== "bekliyor" ? await kopyaGunleri(g.student_id, bugunT) : [];

  // Kuyruktaki yeri: önceki/sonraki ve işlemden sonra açılacak teslim.
  const sira = kuyruk.findIndex((k) => k.id === g.id);
  const onceki = sira > 0 ? kuyruk[sira - 1] : null;
  const sonraki = sira >= 0 && sira < kuyruk.length - 1 ? kuyruk[sira + 1] : null;
  const islemSonrasi = sira >= 0 ? (sonraki ? incelemeAdresi(sonraki.id, filtre) : kuyrukAdresi(filtre)) : null;

  const TurSimgesi = TUR_SIMGESI[g.type];
  const IncelemeSimgesi = g.review_status ? INCELEME_SIMGESI[g.review_status] : null;
  const hedef = [
    g.target_questions != null ? tr.plan.soru(g.target_questions) : null,
    g.target_minutes != null ? tr.plan.dakika(g.target_minutes) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const ts = g.teslim;
  const sayilar = ts
    ? (
        [
          [tr.ogrenci.teslim.cozulen, ts.solved],
          [tr.ogrenci.teslim.dogru, ts.correct],
          [tr.ogrenci.teslim.yanlis, ts.wrong],
          [tr.ogrenci.teslim.bos, ts.blank],
        ] as const
      ).filter(([, n]) => n != null)
    : [];
  const teslimBos = !ts || (sayilar.length === 0 && ts.minutes == null && !ts.note && !g.neden);
  const planAdresi = `/koc/ogrenci/${g.student_id}/plan`;
  const kucuk = buttonVariants({ variant: "ghost", size: "sm", className: "h-9" });

  return (
    <>
      <nav className="flex flex-wrap items-center justify-between gap-2">
        <Link href={kuyrukAdresi(filtre)} className={kucuk}>
          <ArrowLeft aria-hidden />
          {tr.inceleme.kuyrugaDon}
        </Link>
        {sira >= 0 && (
          <span className="flex items-center gap-1">
            {onceki ? (
              <Link href={incelemeAdresi(onceki.id, filtre)} className={kucuk} aria-label={tr.inceleme.onceki}>
                <ChevronLeft aria-hidden />
              </Link>
            ) : null}
            <span className="text-sm text-muted-foreground tabular-nums">{tr.inceleme.sira(sira + 1, kuyruk.length)}</span>
            {sonraki ? (
              <Link href={incelemeAdresi(sonraki.id, filtre)} className={kucuk}>
                {tr.inceleme.sonraki}
                <ChevronRight aria-hidden />
              </Link>
            ) : null}
          </span>
        )}
      </nav>

      <header className="grid gap-2">
        <Link
          href={`/koc/ogrenci/${g.student_id}`}
          className="inline-flex items-center gap-1.5 justify-self-start rounded text-sm font-medium text-muted-foreground outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <UserRound className="size-4" aria-hidden />
          {g.ogrenci.ad}
        </Link>
        <h1 className="text-xl leading-tight font-semibold">{dersEtiketi(g)}</h1>
        <p className="text-sm text-muted-foreground">
          {gunAy(g.date)} {gunAdi(g.date)}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          <DurumRozeti durum={g.status} />
          {g.review_status && IncelemeSimgesi && (
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
              <IncelemeSimgesi className="size-3.5" aria-hidden />
              {tr.secenekler.incelemeDurumu[g.review_status]}
            </span>
          )}
          {g.ilkTarih && (
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
              <RotateCcw className="size-3.5" aria-hidden />
              {tr.inceleme.ilkGorev(kisaGunAy(g.ilkTarih))}
            </span>
          )}
          {g.tekrar && (
            <span className="inline-flex items-center gap-1 rounded-full bg-muted px-2 py-0.5 text-xs font-medium">
              <RotateCcw className="size-3.5" aria-hidden />
              {tr.inceleme.tekrari(kisaGunAy(g.tekrar.tarih))}
              {g.tekrar.durum === "draft" && ` · ${tr.plan.durum.draft}`}
            </span>
          )}
        </div>
      </header>

      {g.hafta.durum === "draft" && <p className="rounded-lg bg-muted p-3 text-sm">{tr.inceleme.taslak}</p>}

      <section className="grid gap-2 rounded-xl border p-4">
        {g.topic && <p className="font-medium">{g.topic}</p>}
        <p className="text-sm whitespace-pre-line">{g.description}</p>
        <p className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <TurSimgesi className="size-3.5" aria-hidden />
            {tr.secenekler.gorevTuru[g.type]}
          </span>
          {hedef && (
            <span className="inline-flex items-center gap-1">
              <Target className="size-3.5" aria-hidden />
              {tr.inceleme.hedef}: {hedef}
            </span>
          )}
          {g.resource && (
            <span className="inline-flex items-center gap-1">
              <BookMarked className="size-3.5" aria-hidden />
              {g.resource}
            </span>
          )}
          {g.photo_required && (
            <span className="inline-flex items-center gap-1 font-medium text-foreground">
              <Camera className="size-3.5" aria-hidden />
              {tr.plan.fotografZorunlu}
            </span>
          )}
        </p>
      </section>

      <section aria-labelledby="teslim-baslik" className="grid gap-3">
        <h2 id="teslim-baslik" className="text-lg font-semibold">
          {tr.inceleme.teslimBaslik}
        </h2>
        {g.status === "bekliyor" && teslimBos ? (
          <p className="text-sm text-muted-foreground">{tr.inceleme.isaretlenmedi}</p>
        ) : teslimBos ? (
          <p className="text-sm text-muted-foreground">{tr.inceleme.teslimYok}</p>
        ) : (
          <div className="grid gap-3">
            {(sayilar.length > 0 || ts?.net != null || ts?.minutes != null) && (
              <dl className="grid grid-cols-3 gap-2 sm:grid-cols-6">
                {sayilar.map(([etiket, n]) => (
                  <div key={etiket} className="grid gap-0.5 rounded-lg bg-muted p-2 text-center">
                    <dt className="text-xs text-muted-foreground">{etiket}</dt>
                    <dd className="text-lg font-semibold tabular-nums">{n}</dd>
                  </div>
                ))}
                {ts?.net != null && (
                  <div className="grid gap-0.5 rounded-lg bg-primary/10 p-2 text-center">
                    <dt className="text-xs text-muted-foreground">{tr.ogrenci.teslim.net}</dt>
                    <dd className="text-lg font-semibold tabular-nums">{sayiYaz(ts.net)}</dd>
                  </div>
                )}
                {ts?.minutes != null && (
                  <div className="grid gap-0.5 rounded-lg bg-muted p-2 text-center">
                    <dt className="text-xs text-muted-foreground">{tr.ogrenci.teslim.sure}</dt>
                    <dd className="text-lg font-semibold tabular-nums">{ts.minutes}</dd>
                  </div>
                )}
              </dl>
            )}
            {g.neden && (
              <div className="grid gap-1 rounded-lg border border-red-200 bg-red-50 p-3 text-sm dark:border-red-900 dark:bg-red-950">
                <p className="font-medium">{tr.inceleme.neden}</p>
                <p className="whitespace-pre-line">{g.neden}</p>
              </div>
            )}
            {ts?.note && (
              <div className="grid gap-1 rounded-lg border p-3 text-sm">
                <p className="font-medium">{tr.inceleme.not}</p>
                <p className="whitespace-pre-line">{ts.note}</p>
              </div>
            )}
          </div>
        )}
      </section>

      <section aria-labelledby="fotograf-baslik" className="grid gap-2">
        <h2 id="fotograf-baslik" className="text-lg font-semibold">
          {tr.inceleme.fotograflar} <span className="text-sm font-normal text-muted-foreground tabular-nums">({fotograflar.length})</span>
        </h2>
        {fotograflar.length ? (
          <>
            <FotografGalerisi fotograflar={fotograflar} />
            <p className="text-xs text-muted-foreground">{tr.inceleme.fotografIpucu}</p>
          </>
        ) : (
          <p className="text-sm text-muted-foreground">{tr.inceleme.fotografYok}</p>
        )}
      </section>

      <section aria-labelledby="yorum-baslik" className="grid gap-2">
        <h2 id="yorum-baslik" className="text-lg font-semibold">
          {tr.yorum.baslik}
        </h2>
        <YorumBolumu key={g.id} gorevId={g.id} rol="coach" />
      </section>

      <IncelemePaneli
        key={g.id}
        gorevId={g.id}
        durum={g.status}
        sonuc={g.review_status}
        gorulen={g.student_activity_at}
        sonrakiAdres={islemSonrasi}
        kopyaGunleri={gunler}
        tekrarVar={g.tekrar !== null}
        planAdresi={planAdresi}
        bugun={bugunT}
      />
    </>
  );
}
