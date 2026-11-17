import { ArrowLeft } from "lucide-react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { buttonVariants } from "@/components/ui/button";
import { Yukleniyor } from "@/components/yukleniyor";
import { rolGerekli } from "@/lib/auth/oturum";
import { tr } from "@/lib/i18n/tr";
import { uuidGecerli, type Gorev } from "@/lib/plan/gorev";
import { haftaBasiBul } from "@/lib/koc/veri";
import { createClient } from "@/lib/supabase/server";
import { teslimVarMi } from "@/lib/teslim/kurallar";
import { bugun, gunEkle, haftaGunuGecerli, tarihGecerli } from "@/lib/tarih/hafta";
import { PlanEditoru } from "./plan-editoru";

export const metadata: Metadata = { title: tr.plan.baslik };

export default function PlanSayfasi({ params, searchParams }: PageProps<"/koc/ogrenci/[id]/plan">) {
  return (
    <div className="grid gap-4">
      <Suspense fallback={null}>
        <GeriBaglantisi params={params} />
      </Suspense>
      <Suspense fallback={<Yukleniyor />}>
        <Plan params={params} searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function GeriBaglantisi({ params }: Pick<PageProps<"/koc/ogrenci/[id]/plan">, "params">) {
  const { id } = await params;
  return (
    <Link
      href={uuidGecerli(id) ? `/koc/ogrenci/${id}` : "/koc"}
      className={buttonVariants({ variant: "ghost", size: "sm", className: "justify-self-start" })}
    >
      <ArrowLeft aria-hidden />
      {tr.plan.ogrenciSayfasi}
    </Link>
  );
}

async function Plan({ params, searchParams }: Pick<PageProps<"/koc/ogrenci/[id]/plan">, "params" | "searchParams">) {
  const koc = await rolGerekli("coach");
  const { id } = await params;
  const { hafta } = await searchParams;
  if (!uuidGecerli(id)) notFound();

  // RLS: koç yalnızca kendi öğrencisini görür.
  const supabase = await createClient();
  const { data: ogrenci } = await supabase
    .from("profiles")
    .select("id, full_name, week_start_day")
    .eq("id", id)
    .eq("coach_id", koc.id)
    .eq("role", "student")
    .maybeSingle();
  if (!ogrenci || !haftaGunuGecerli(ogrenci.week_start_day)) notFound();

  // Hafta: adresteki tarihi (yoksa bugünü) içeren kayıtlı hafta; yoksa öğrencinin başlangıç gününde başlayan hafta.
  // (Başlangıç günü sonradan değiştiyse eski haftalar kendi başlangıçlarıyla açılır.)
  const bugunT = bugun();
  const istenen = typeof hafta === "string" && tarihGecerli(hafta) ? hafta : bugunT;
  const basi = await haftaBasiBul(supabase, id, istenen, ogrenci.week_start_day);

  const [{ data: kayit }, { data: onceki }] = await Promise.all([
    supabase
      .from("weeks")
      .select(
        "id, status, goals, week_coach_notes(body), tasks(id, date, exam, subject, topic, type, target_questions, target_minutes, resource, description, photo_required, sort_order, status, review_status, repeated_from, submissions(solved, correct, wrong, blank, minutes, note, reason_if_failed, submission_photos(count)))",
      )
      .eq("student_id", id)
      .eq("start_date", basi)
      .maybeSingle(),
    supabase
      .from("weeks")
      .select("tasks(count)")
      .eq("student_id", id)
      .eq("start_date", gunEkle(basi, -7))
      .maybeSingle(),
  ]);

  const gorevler: Gorev[] = (kayit?.tasks ?? []).map(({ submissions, ...g }) => ({
    ...g,
    teslimVar: teslimVarMi(submissions),
  }));

  return (
    <PlanEditoru
      key={basi}
      ogrenci={{ id: ogrenci.id, ad: ogrenci.full_name }}
      basi={basi}
      bugun={bugunT}
      hafta={kayit ? { durum: kayit.status, hedefler: kayit.goals ?? "" } : null}
      ozelNot={kayit?.week_coach_notes?.body ?? ""}
      gorevler={gorevler}
      gecenHaftaGorevSayisi={onceki?.tasks[0]?.count ?? 0}
    />
  );
}
