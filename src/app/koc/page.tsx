import { CalendarDays, CircleCheck, Clock, UserPlus } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { HaftaDurumuRozeti } from "@/components/plan/hafta-durumu-rozeti";
import { Yukleniyor } from "@/components/yukleniyor";
import { rolGerekli } from "@/lib/auth/oturum";
import { tr } from "@/lib/i18n/tr";
import { createClient } from "@/lib/supabase/server";
import { bugun, haftaBasi, haftaGunuGecerli } from "@/lib/tarih/hafta";
import { telefonGoster } from "@/lib/telefon";
import { YeniBaglanti } from "./yeni-baglanti";

export const metadata: Metadata = { title: tr.koc.baslik };

export default function KocSayfasi() {
  return (
    <div className="mx-auto grid w-full max-w-5xl gap-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-semibold tracking-tight">{tr.koc.baslik}</h1>
        <Link href="/koc/ogrenci-ekle" className={buttonVariants({ className: "h-10" })}>
          <UserPlus aria-hidden />
          {tr.koc.ogrenciEkle}
        </Link>
      </div>
      <Suspense fallback={<Yukleniyor />}>
        <OgrenciListesi />
      </Suspense>
    </div>
  );
}

async function OgrenciListesi() {
  const koc = await rolGerekli("coach");
  const supabase = await createClient();
  const { data: ogrenciler } = await supabase
    .from("profiles")
    .select("id, full_name, phone, grade, field, week_start_day, consents(id)")
    .eq("coach_id", koc.id)
    .eq("role", "student")
    .eq("archived", false)
    .order("full_name");

  if (!ogrenciler?.length) {
    return <p className="text-muted-foreground">{tr.koc.bos}</p>;
  }

  // Her öğrencinin bu haftası (hafta başlangıç günü öğrenciye göre değişir).
  const bugunT = bugun();
  const buHafta = new Map(
    ogrenciler.map((o) => [o.id, haftaBasi(bugunT, haftaGunuGecerli(o.week_start_day) ? o.week_start_day : 1)]),
  );
  const { data: haftalar } = await supabase
    .from("weeks")
    .select("student_id, start_date, status")
    .in("student_id", ogrenciler.map((o) => o.id))
    .in("start_date", [...new Set(buHafta.values())]);
  const durumlar = new Map(
    (haftalar ?? [])
      .filter((h) => buHafta.get(h.student_id) === h.start_date)
      .map((h) => [h.student_id, h.status]),
  );

  return (
    <ul className="grid gap-3">
      {ogrenciler.map((o) => {
        const aktif = o.consents.length > 0;
        const ozet = [
          o.grade ? tr.secenekler.sinif[o.grade as keyof typeof tr.secenekler.sinif] : null,
          o.field ? tr.secenekler.alan[o.field] : null,
          o.phone ? telefonGoster(o.phone) : tr.koc.ozet.telefonYok,
        ]
          .filter(Boolean)
          .join(" · ");
        return (
          <li key={o.id}>
            <Card size="sm">
              <CardContent className="grid gap-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div className="grid gap-0.5">
                    <span className="font-medium">{o.full_name}</span>
                    <span className="text-xs text-muted-foreground">{ozet}</span>
                  </div>
                  {aktif ? (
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
                <div className="flex flex-wrap items-center gap-2">
                  <Link
                    href={`/koc/ogrenci/${o.id}/plan`}
                    className={buttonVariants({ size: "sm" })}
                  >
                    <CalendarDays aria-hidden />
                    {tr.koc.haftalikPlan}
                  </Link>
                  <span className="text-xs text-muted-foreground">{tr.koc.buHaftaninPlani}:</span>
                  <HaftaDurumuRozeti durum={durumlar.get(o.id) ?? null} />
                </div>
                <YeniBaglanti ogrenciId={o.id} />
              </CardContent>
            </Card>
          </li>
        );
      })}
    </ul>
  );
}
