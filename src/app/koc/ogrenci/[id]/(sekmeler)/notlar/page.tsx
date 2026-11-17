import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { HaftaNotlari } from "@/app/koc/ogrenci/[id]/plan/hafta-notlari";
import { HaftaDurumuRozeti } from "@/components/plan/hafta-durumu-rozeti";
import { Yukleniyor } from "@/components/yukleniyor";
import { rolGerekli } from "@/lib/auth/oturum";
import { tr } from "@/lib/i18n/tr";
import { gorusmeNotlari, haftaBasiBul, ogrenciProfili } from "@/lib/koc/veri";
import { uuidGecerli } from "@/lib/plan/gorev";
import { createClient } from "@/lib/supabase/server";
import { haftaAraligi } from "@/lib/tarih/bicim";
import { bugun } from "@/lib/tarih/hafta";

export const metadata: Metadata = { title: tr.ogrenciDetay.sekmeler.notlar };

export default function NotlarSayfasi({ params }: PageProps<"/koc/ogrenci/[id]/notlar">) {
  return (
    <Suspense fallback={<Yukleniyor />}>
      <Notlar params={params} />
    </Suspense>
  );
}

/**
 * Görüşme notları: her haftanın hedefleri (öğrenci görür) ve koçun özel notu (öğrenci asla görmez),
 * en yeni hafta üstte. Bu haftanın kaydı yoksa da boş olarak gösterilir; ilk kayıtta hafta (taslak) açılır.
 * Yalnızca koç ekranıdır; öğrenci tarafındaki hiçbir sorgu özel notu okumaz.
 */
async function Notlar({ params }: Pick<PageProps<"/koc/ogrenci/[id]/notlar">, "params">) {
  const koc = await rolGerekli("coach");
  const { id } = await params;
  if (!uuidGecerli(id)) notFound();
  const o = await ogrenciProfili(koc.id, id);
  if (!o) notFound();

  const [haftalar, buHafta] = await Promise.all([
    gorusmeNotlari(id),
    haftaBasiBul(await createClient(), id, bugun(), o.week_start_day),
  ]);
  const liste: { basi: string; durum: (typeof haftalar)[number]["durum"] | null; hedefler: string; ozelNot: string }[] =
    haftalar.some((h) => h.basi === buHafta) ? haftalar : [{ basi: buHafta, durum: null, hedefler: "", ozelNot: "" }, ...haftalar];
  // İleride başlayan haftalar en üstte; bu hafta onların altında olacak şekilde sırala.
  liste.sort((a, b) => (a.basi < b.basi ? 1 : -1));

  return (
    <div className="grid gap-5">
      <p className="text-sm text-muted-foreground">{tr.ogrenciDetay.notlar.aciklama}</p>
      {liste.map((h) => (
        <section key={h.basi} aria-label={haftaAraligi(h.basi)} className="grid gap-2">
          <h2 className="flex flex-wrap items-center gap-2 font-semibold">
            {haftaAraligi(h.basi)}
            <HaftaDurumuRozeti durum={h.durum} />
          </h2>
          <HaftaNotlari ogrenciId={id} basi={h.basi} hedefler={h.hedefler} ozelNot={h.ozelNot} kimlikEki={`-${h.basi}`} />
        </section>
      ))}
    </div>
  );
}
