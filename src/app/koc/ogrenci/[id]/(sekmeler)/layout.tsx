import { ArrowLeft, CalendarDays, CalendarX, CircleCheck, Clock } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Badge } from "@/components/ui/badge";
import { buttonVariants } from "@/components/ui/button";
import { Yukleniyor } from "@/components/yukleniyor";
import { rolGerekli } from "@/lib/auth/oturum";
import { tr } from "@/lib/i18n/tr";
import { ogrenciProfili } from "@/lib/koc/veri";
import { uuidGecerli } from "@/lib/plan/gorev";
import { Sekmeler } from "./sekmeler";

/** Koçun öğrenci sayfası: başlık, sekmeler (Bu hafta, Geçmiş haftalar, Görüşme notları, Profil). */
export default function OgrenciLayout({ children, params }: LayoutProps<"/koc/ogrenci/[id]">) {
  return (
    <div className="mx-auto grid w-full max-w-5xl gap-4">
      <Link href="/koc" className={buttonVariants({ variant: "ghost", size: "sm", className: "justify-self-start" })}>
        <ArrowLeft aria-hidden />
        {tr.koc.listeyeDon}
      </Link>
      <Suspense fallback={<Yukleniyor />}>
        <Baslik params={params} />
      </Suspense>
      {children}
    </div>
  );
}

async function Baslik({ params }: Pick<LayoutProps<"/koc/ogrenci/[id]">, "params">) {
  const koc = await rolGerekli("coach");
  const { id } = await params;
  if (!uuidGecerli(id)) notFound();
  const o = await ogrenciProfili(koc.id, id);
  if (!o) notFound();

  const ozet = [
    o.grade ? tr.secenekler.sinif[o.grade as keyof typeof tr.secenekler.sinif] : null,
    o.field ? tr.secenekler.alan[o.field] : null,
    o.target,
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">{o.full_name}</h1>
          {ozet && <p className="text-sm text-muted-foreground">{ozet}</p>}
          <div className="flex flex-wrap gap-1">
            {o.archived ? (
              <Badge className="bg-muted text-muted-foreground">{tr.koc.panel.arsivde}</Badge>
            ) : o.aktif ? (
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
            {!o.exam_date && !o.archived && (
              <Link href={`/koc/ogrenci/${o.id}/profil`} className="rounded-4xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50">
                <Badge className="bg-amber-100 text-amber-900 hover:bg-amber-200 dark:bg-amber-950 dark:text-amber-200">
                  <CalendarX aria-hidden />
                  {tr.ogrenciDetay.sinavTarihiYok}
                </Badge>
              </Link>
            )}
          </div>
        </div>
        <Link href={`/koc/ogrenci/${o.id}/plan`} className={buttonVariants({ className: "h-10" })}>
          <CalendarDays aria-hidden />
          {tr.ogrenciDetay.planiDuzenle}
        </Link>
      </div>
      <Sekmeler ogrenciId={o.id} />
    </div>
  );
}
