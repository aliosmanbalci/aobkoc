import { ChevronRight } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { HaftaDurumuRozeti } from "@/components/plan/hafta-durumu-rozeti";
import { Yukleniyor } from "@/components/yukleniyor";
import { rolGerekli } from "@/lib/auth/oturum";
import { tr } from "@/lib/i18n/tr";
import { haftaListesi, ogrenciProfili } from "@/lib/koc/veri";
import { ilerleme } from "@/lib/plan/durum";
import { uuidGecerli } from "@/lib/plan/gorev";
import { haftaAraligi } from "@/lib/tarih/bicim";
import { bugun, gunEkle } from "@/lib/tarih/hafta";

export const metadata: Metadata = { title: tr.ogrenciDetay.sekmeler.gecmis };

export default function GecmisSayfasi({ params }: PageProps<"/koc/ogrenci/[id]/gecmis">) {
  return (
    <Suspense fallback={<Yukleniyor />}>
      <Gecmis params={params} />
    </Suspense>
  );
}

/** Öğrencinin kayıtlı haftaları (yeniden eskiye): tamamlanma yüzdesi ve yayın durumu. Dokununca o hafta açılır. */
async function Gecmis({ params }: Pick<PageProps<"/koc/ogrenci/[id]/gecmis">, "params">) {
  const koc = await rolGerekli("coach");
  const { id } = await params;
  if (!uuidGecerli(id) || !(await ogrenciProfili(koc.id, id))) notFound();

  const haftalar = await haftaListesi(id);
  const bugunT = bugun();
  const g = tr.ogrenciDetay.gecmis;

  if (!haftalar.length) return <p className="text-sm text-muted-foreground">{g.bos}</p>;

  return (
    <ol className="grid gap-2">
      {haftalar.map((h) => {
        const { tamamlanan, toplam, yuzde } = ilerleme(h.durumlar.map((status) => ({ status })));
        const buHafta = h.basi <= bugunT && bugunT <= gunEkle(h.basi, 6);
        return (
          <li key={h.basi}>
            <Link
              href={`/koc/ogrenci/${id}?hafta=${h.basi}`}
              className="grid gap-2 rounded-xl border bg-card p-3 outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <span className="flex flex-wrap items-center justify-between gap-2">
                <span className="flex flex-wrap items-center gap-2 font-medium">
                  {haftaAraligi(h.basi)}
                  {buHafta && (
                    <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-primary-foreground">{g.bugunkuHafta}</span>
                  )}
                  {h.basi > bugunT && <span className="rounded-full bg-muted px-2 py-0.5 text-xs">{g.gelecek}</span>}
                </span>
                <span className="flex items-center gap-2">
                  <HaftaDurumuRozeti durum={h.durum} />
                  <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                </span>
              </span>
              <span className="flex flex-wrap items-center gap-3 text-sm text-muted-foreground tabular-nums">
                <span>{g.gorevSayisi(toplam)}</span>
                {toplam > 0 && <span className="text-foreground">{tr.koc.panel.yuzde(yuzde, tamamlanan, toplam)}</span>}
              </span>
              {toplam > 0 && (
                <span aria-hidden className="h-1.5 overflow-hidden rounded-full bg-muted">
                  <span className="block h-full rounded-full bg-green-600 dark:bg-green-500" style={{ width: `${yuzde}%` }} />
                </span>
              )}
            </Link>
          </li>
        );
      })}
    </ol>
  );
}
