import { ChevronRight, MessageSquare } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Yukleniyor } from "@/components/yukleniyor";
import { rolGerekli } from "@/lib/auth/oturum";
import { tr } from "@/lib/i18n/tr";
import { kocunOkunmamisYorumlari } from "@/lib/koc/veri";
import { dersEtiketi } from "@/lib/plan/gorev";
import { anMetni, kisaGunAy } from "@/lib/tarih/bicim";

export const metadata: Metadata = { title: tr.yorum.kocBaslik };

export default function YorumlarSayfasi() {
  return (
    <div className="mx-auto grid w-full max-w-3xl gap-6">
      <header className="grid gap-1">
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <MessageSquare className="size-6" aria-hidden />
          {tr.yorum.kocBaslik}
        </h1>
        <p className="text-muted-foreground">{tr.yorum.kocAciklama}</p>
      </header>
      <Suspense fallback={<Yukleniyor />}>
        <Liste />
      </Suspense>
    </div>
  );
}

/** Öğrencilerin yazdığı, koçun henüz okumadığı yorumlar (görev başına). Görevi açınca okundu sayılır. */
async function Liste() {
  const koc = await rolGerekli("coach");
  const gorevler = await kocunOkunmamisYorumlari(koc.id);
  const simdi = new Date();

  if (!gorevler.length) {
    return <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">{tr.yorum.kocBos}</p>;
  }

  return (
    <ol className="grid gap-2">
      {gorevler.map((g) => (
        <li key={g.gorevId}>
          <Link
            href={`/koc/inceleme/${g.gorevId}`}
            className="flex items-center justify-between gap-3 rounded-xl border bg-card p-3 outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <span className="grid min-w-0 gap-0.5">
              <span className="font-semibold">{g.ogrenci}</span>
              <span className="text-sm">
                <span className="font-medium">{dersEtiketi(g.ders)}</span>
                <span className="text-muted-foreground"> · {kisaGunAy(g.tarih)}</span>
              </span>
              <span className="truncate text-sm text-muted-foreground">{g.aciklama}</span>
              <span className="text-xs text-muted-foreground">{anMetni(g.son, simdi)}</span>
            </span>
            <span className="flex shrink-0 items-center gap-2">
              <span className="rounded-full bg-violet-100 px-2 py-0.5 text-xs font-medium text-violet-800 tabular-nums dark:bg-violet-950 dark:text-violet-300">
                {tr.yorum.yeni(g.sayi)}
              </span>
              <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
            </span>
          </Link>
        </li>
      ))}
    </ol>
  );
}
