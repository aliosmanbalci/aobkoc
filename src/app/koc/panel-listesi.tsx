"use client";

import {
  CalendarDays,
  CircleAlert,
  CircleCheck,
  ClipboardCheck,
  Clock,
  Link2,
  MessageSquare,
  Search,
  UserRound,
} from "lucide-react";
import Link from "next/link";
import { useState } from "react";
import { cn } from "cn";
import { HaftaDurumuRozeti } from "@/components/plan/hafta-durumu-rozeti";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { tr } from "@/lib/i18n/tr";
import type { PanelOgrencisi } from "@/lib/koc/veri";

export type PanelKarti = PanelOgrencisi & { sonGirisMetni: string | null; sonIslemMetni: string | null };

const p = tr.koc.panel;

/** Türkçe harf duyarsız arama: "ŞULE" ~ "şule", "ı" ~ "i". */
const sadelestir = (s: string) =>
  s
    .toLocaleLowerCase("tr-TR")
    .normalize("NFD")
    .replace(/[̀-ͯ]/g, "")
    .replace(/ı/g, "i");

/** Öğrenci kartları: ada göre anlık arama; arşivdekiler varsayılan olarak gizli. */
export function PanelListesi({ kartlar }: { kartlar: PanelKarti[] }) {
  const [arama, setArama] = useState("");
  const [arsivAcik, setArsivAcik] = useState(false);

  const aranan = sadelestir(arama.trim());
  const eslesen = kartlar.filter((k) => !aranan || sadelestir(k.ad).includes(aranan));
  const aktifler = eslesen.filter((k) => !k.arsiv);
  const arsiv = eslesen.filter((k) => k.arsiv);
  const arsivSayisi = kartlar.filter((k) => k.arsiv).length;

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="grid w-full max-w-sm gap-1.5">
          <Label htmlFor="ogrenci-ara">{p.ara}</Label>
          <div className="relative">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
            <Input
              id="ogrenci-ara"
              type="search"
              value={arama}
              onChange={(e) => setArama(e.target.value)}
              placeholder={p.araYerTutucu}
              autoComplete="off"
              className="h-10 pl-8"
            />
          </div>
        </div>
        {arsivSayisi > 0 && (
          <button
            type="button"
            onClick={() => setArsivAcik((a) => !a)}
            aria-expanded={arsivAcik}
            className="rounded text-sm font-medium text-primary underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            {arsivAcik ? p.arsivGizle : p.arsivGoster} ({arsivSayisi})
          </button>
        )}
      </div>

      {aktifler.length === 0 && aranan ? (
        <p className="text-sm text-muted-foreground">{p.sonucYok}</p>
      ) : (
        <ul className="grid gap-3 md:grid-cols-2 xl:grid-cols-3">
          {aktifler.map((k) => (
            <li key={k.id}>
              <OgrenciKarti k={k} />
            </li>
          ))}
        </ul>
      )}

      {arsivAcik && arsiv.length > 0 && (
        <section aria-labelledby="arsiv-baslik" className="grid gap-3">
          <h2 id="arsiv-baslik" className="text-lg font-semibold">
            {p.arsivBaslik}
          </h2>
          <ul className="grid gap-3 opacity-80 md:grid-cols-2 xl:grid-cols-3">
            {arsiv.map((k) => (
              <li key={k.id}>
                <OgrenciKarti k={k} />
              </li>
            ))}
          </ul>
        </section>
      )}
    </div>
  );
}

function Ilerleme({ etiket, deger, ek }: { etiket: string; deger: PanelOgrencisi["bugun"]; ek?: React.ReactNode }) {
  return (
    <div className="grid gap-1">
      <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <span className="text-muted-foreground">{etiket}</span>
        <span className="flex items-center gap-2">
          <span className="font-medium tabular-nums">
            {deger.toplam ? p.yuzde(deger.yuzde, deger.tamamlanan, deger.toplam) : p.gorevYok}
          </span>
          {ek}
        </span>
      </div>
      {deger.toplam > 0 && (
        <div
          role="progressbar"
          aria-label={etiket}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={deger.yuzde}
          className="h-1.5 overflow-hidden rounded-full bg-muted"
        >
          <div className="h-full rounded-full bg-green-600 dark:bg-green-500" style={{ width: `${deger.yuzde}%` }} />
        </div>
      )}
    </div>
  );
}

function OgrenciKarti({ k }: { k: PanelKarti }) {
  const ozet = [
    k.sinif ? tr.secenekler.sinif[k.sinif as keyof typeof tr.secenekler.sinif] : null,
    k.alan ? tr.secenekler.alan[k.alan] : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const geride = !k.arsiv && k.sonGunler.geride;
  const sayac = "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium";

  return (
    <article
      aria-labelledby={`ogrenci-${k.id}`}
      className={cn(
        "grid h-full gap-3 rounded-xl border bg-card p-4 text-card-foreground shadow-xs",
        geride && "border-l-4 border-l-red-600 dark:border-l-red-500",
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="grid min-w-0 gap-0.5">
          <h3 id={`ogrenci-${k.id}`} className="truncate font-semibold">
            <Link href={`/koc/ogrenci/${k.id}`} className="rounded outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50">
              {k.ad}
            </Link>
          </h3>
          {ozet && <span className="text-xs text-muted-foreground">{ozet}</span>}
        </div>
        <div className="flex flex-wrap gap-1">
          {geride && (
            <Badge className="bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300">
              <CircleAlert aria-hidden />
              {p.geride}
            </Badge>
          )}
          {k.arsiv ? (
            <Badge className="bg-muted text-muted-foreground">{p.arsivde}</Badge>
          ) : k.aktif ? (
            <Badge className="bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300">
              <CircleCheck aria-hidden />
              {tr.koc.durum.aktif}
            </Badge>
          ) : (
            <Badge className="bg-muted text-muted-foreground">
              <Clock aria-hidden />
              {tr.koc.durum.davetBekliyor}
            </Badge>
          )}
        </div>
      </div>

      <div className="grid gap-2">
        <Ilerleme etiket={p.bugun} deger={k.bugun} />
        <Ilerleme etiket={p.hafta} deger={k.hafta} ek={<HaftaDurumuRozeti durum={k.haftaDurumu} />} />
      </div>

      {(k.gerideGorev > 0 || k.bekleyenInceleme > 0 || k.okunmamisYorum > 0) && (
        <div className="flex flex-wrap gap-1.5">
          {k.gerideGorev > 0 && (
            <span className={cn(sayac, "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300")}>
              <CircleAlert className="size-3.5" aria-hidden />
              {p.gerideGorev(k.gerideGorev)}
            </span>
          )}
          {k.bekleyenInceleme > 0 && (
            <Link
              href={`/koc/inceleme?ogrenci=${k.id}`}
              className={cn(sayac, "bg-sky-100 text-sky-800 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-sky-950 dark:text-sky-300")}
            >
              <ClipboardCheck className="size-3.5" aria-hidden />
              {p.bekleyenInceleme(k.bekleyenInceleme)}
            </Link>
          )}
          {k.okunmamisYorum > 0 && (
            <Link
              href="/koc/yorumlar"
              className={cn(sayac, "bg-violet-100 text-violet-800 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50 dark:bg-violet-950 dark:text-violet-300")}
            >
              <MessageSquare className="size-3.5" aria-hidden />
              {p.okunmamisYorum(k.okunmamisYorum)}
            </Link>
          )}
        </div>
      )}

      <dl className="grid grid-cols-[auto_1fr] gap-x-2 gap-y-0.5 text-xs">
        <dt className="text-muted-foreground">{p.sonGiris}:</dt>
        <dd>{k.sonGirisMetni ?? p.hic}</dd>
        <dt className="text-muted-foreground">{p.sonIslem}:</dt>
        <dd>{k.sonIslemMetni ?? p.hic}</dd>
      </dl>

      <div className="mt-auto flex flex-wrap gap-2">
        <Link href={`/koc/ogrenci/${k.id}`} className={buttonVariants({ size: "sm", variant: "outline" })}>
          <UserRound aria-hidden />
          {p.detay}
        </Link>
        <Link href={`/koc/ogrenci/${k.id}/plan`} className={buttonVariants({ size: "sm" })}>
          <CalendarDays aria-hidden />
          {tr.koc.haftalikPlan}
        </Link>
        {!k.aktif && !k.arsiv && (
          <Link href={`/koc/ogrenci/${k.id}/profil`} className={buttonVariants({ size: "sm", variant: "ghost" })}>
            <Link2 aria-hidden />
            {p.davet}
          </Link>
        )}
      </div>
    </article>
  );
}
