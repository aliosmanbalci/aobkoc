import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { YeniBaglanti } from "@/app/koc/yeni-baglanti";
import { Yukleniyor } from "@/components/yukleniyor";
import { rolGerekli } from "@/lib/auth/oturum";
import { tr } from "@/lib/i18n/tr";
import { ogrenciProfili, sonHaftaBitisi } from "@/lib/koc/veri";
import { uuidGecerli } from "@/lib/plan/gorev";
import { bugun } from "@/lib/tarih/hafta";
import { OgrenciSil } from "./ogrenci-sil";
import { ArsivDugmesi, ProfilFormu } from "./profil-formu";

export const metadata: Metadata = { title: tr.ogrenciDetay.sekmeler.profil };

export default function ProfilSayfasi({ params }: PageProps<"/koc/ogrenci/[id]/profil">) {
  return (
    <Suspense fallback={<Yukleniyor />}>
      <Profil params={params} />
    </Suspense>
  );
}

async function Profil({ params }: Pick<PageProps<"/koc/ogrenci/[id]/profil">, "params">) {
  const koc = await rolGerekli("coach");
  const { id } = await params;
  if (!uuidGecerli(id)) notFound();
  const [o, sonBitis] = await Promise.all([ogrenciProfili(koc.id, id), sonHaftaBitisi(id)]);
  if (!o) notFound();

  // Bu hafta veya sonrası için kayıtlı hafta varsa hiçbir yeni başlangıç günü mevcut haftalarla çakışmadan
  // uygulanamaz (veritabanındaki limit_week_start_day_change ile aynı kural).
  const haftaBasiKilitli = sonBitis !== null && sonBitis >= bugun();
  const p = tr.ogrenciDetay.profil;
  const kutu = "grid gap-3 rounded-xl border p-4";

  return (
    <div className="grid gap-4 lg:grid-cols-[3fr_2fr] lg:items-start">
      <section aria-labelledby="bilgi-baslik" className={kutu}>
        <h2 id="bilgi-baslik" className="font-semibold">
          {p.bilgiBaslik}
        </h2>
        <ProfilFormu ogrenci={o} haftaBasiKilitli={haftaBasiKilitli} />
      </section>
      <div className="grid gap-4">
        <section aria-labelledby="baglanti-baslik" className={kutu}>
          <h2 id="baglanti-baslik" className="font-semibold">
            {p.baglantiBaslik}
          </h2>
          <p className="text-sm text-muted-foreground">{p.baglantiAciklama}</p>
          <YeniBaglanti ogrenciId={o.id} />
        </section>
        <section aria-labelledby="arsiv-baslik" className={kutu}>
          <h2 id="arsiv-baslik" className="font-semibold">
            {p.arsiv.baslik}
          </h2>
          <p className="text-sm text-muted-foreground">{p.arsiv.aciklama}</p>
          <ArsivDugmesi ogrenciId={o.id} arsivde={o.archived} />
        </section>
        <section
          aria-labelledby="sil-baslik"
          className="grid gap-3 rounded-xl border border-red-300 p-4 dark:border-red-900"
        >
          <h2 id="sil-baslik" className="font-semibold text-red-700 dark:text-red-400">
            {p.sil.baslik}
          </h2>
          <p className="text-sm text-muted-foreground">{p.sil.aciklama}</p>
          <OgrenciSil ogrenciId={o.id} ad={o.full_name} arsivde={o.archived} />
        </section>
      </div>
    </div>
  );
}
