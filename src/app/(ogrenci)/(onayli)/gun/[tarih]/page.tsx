import { ChevronLeft, ChevronRight, CalendarDays } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Yukleniyor } from "@/components/yukleniyor";
import { rolGerekli } from "@/lib/auth/oturum";
import { tr } from "@/lib/i18n/tr";
import { gorevleriAl } from "@/lib/ogrenci/veri";
import { gunAdi, gunAy } from "@/lib/tarih/bicim";
import { bugun, gunEkle, parcalar, tarihGecerli } from "@/lib/tarih/hafta";
import { GunEkrani } from "../../gun-ekrani";

export const metadata: Metadata = { title: tr.ogrenci.hafta.baslik };

/** Haftadaki tek bir gün. Geçmiş günler 2 gün sonra kilitlenir; ileriki günler işaretlenebilir. */
export default function GunSayfasi({ params }: PageProps<"/gun/[tarih]">) {
  return (
    <Suspense fallback={<Yukleniyor />}>
      <Gun params={params} />
    </Suspense>
  );
}

async function Gun({ params }: Pick<PageProps<"/gun/[tarih]">, "params">) {
  const ogrenci = await rolGerekli("student");
  const { tarih } = await params;
  if (!tarihGecerli(tarih)) notFound();

  const bugunT = bugun();
  if (tarih === bugunT) redirect("/bugun");

  const gorevler = await gorevleriAl(ogrenci.id, tarih, tarih);
  const kucukDugme = buttonVariants({ variant: "ghost", size: "sm", className: "h-9" });

  return (
    <GunEkrani
      baslik={gunAdi(tarih)}
      tarihMetni={`${gunAy(tarih)} ${parcalar(tarih).yil}`}
      bugun={bugunT}
      gorevler={gorevler}
      bosMetin={tr.ogrenci.gun.gorevYok}
      gezinti={
        <nav className="flex items-center justify-between gap-2">
          <Link href={`/gun/${gunEkle(tarih, -1)}`} className={kucukDugme}>
            <ChevronLeft aria-hidden />
            {tr.ogrenci.gun.oncekiGun}
          </Link>
          <Link href={`/hafta?hafta=${tarih}`} className={kucukDugme}>
            <CalendarDays aria-hidden />
            {tr.ogrenci.gun.haftaya}
          </Link>
          <Link href={`/gun/${gunEkle(tarih, 1)}`} className={kucukDugme}>
            {tr.ogrenci.gun.sonrakiGun}
            <ChevronRight aria-hidden />
          </Link>
        </nav>
      }
    />
  );
}
