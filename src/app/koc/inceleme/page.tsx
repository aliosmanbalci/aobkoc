import { Camera, ChevronRight, ClipboardCheck, MessageSquare } from "lucide-react";
import type { Metadata } from "next";
import Form from "next/form";
import Link from "next/link";
import { Suspense } from "react";
import { Secim } from "@/components/form";
import { DurumRozeti } from "@/components/plan/durum-rozetleri";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Yukleniyor } from "@/components/yukleniyor";
import { rolGerekli } from "@/lib/auth/oturum";
import { tr } from "@/lib/i18n/tr";
import { incelemeAdresi, kuyrukFiltresiOku } from "@/lib/koc/kuyruk";
import { incelemeKuyrugu } from "@/lib/koc/veri";
import { dersEtiketi } from "@/lib/plan/gorev";
import { createClient } from "@/lib/supabase/server";
import { anMetni, kisaGunAy } from "@/lib/tarih/bicim";
import { ozetParcalari } from "@/lib/teslim/kurallar";

export const metadata: Metadata = { title: tr.inceleme.baslik };

export default function IncelemeSayfasi({ searchParams }: PageProps<"/koc/inceleme">) {
  return (
    <div className="mx-auto grid w-full max-w-4xl gap-6">
      <header className="grid gap-1">
        <h1 className="flex items-center gap-2 text-2xl font-semibold tracking-tight">
          <ClipboardCheck className="size-6" aria-hidden />
          {tr.inceleme.baslik}
        </h1>
        <p className="text-muted-foreground">{tr.inceleme.aciklama}</p>
      </header>
      <Suspense fallback={<Yukleniyor />}>
        <Kuyruk searchParams={searchParams} />
      </Suspense>
    </div>
  );
}

async function Kuyruk({ searchParams }: Pick<PageProps<"/koc/inceleme">, "searchParams">) {
  const koc = await rolGerekli("coach");
  const filtre = kuyrukFiltresiOku(await searchParams);
  const supabase = await createClient();

  const [gorevler, { data: ogrenciler }] = await Promise.all([
    incelemeKuyrugu(koc.id, filtre),
    supabase
      .from("profiles")
      .select("id, full_name")
      .eq("coach_id", koc.id)
      .eq("role", "student")
      .eq("archived", false)
      .order("full_name"),
  ]);
  const simdi = new Date();
  const f = tr.inceleme.filtre;
  const suzuldu = Boolean(filtre.ogrenci || filtre.gun);

  return (
    <div className="grid gap-4">
      <Form action="/koc/inceleme" className="grid gap-3 rounded-xl border p-3 sm:grid-cols-[1fr_auto_auto_auto] sm:items-end">
        <Secim
          id="ogrenci"
          etiket={f.ogrenci}
          secenekler={(ogrenciler ?? []).map((o) => ({ deger: o.id, etiket: o.full_name }))}
          bosSecenek={f.tumu}
          defaultValue={filtre.ogrenci ?? ""}
        />
        <div className="grid gap-1.5">
          <Label htmlFor="gun">{f.gun}</Label>
          <Input id="gun" name="gun" type="date" defaultValue={filtre.gun ?? ""} className="h-10" />
        </div>
        <Secim
          id="sira"
          etiket={f.sira}
          secenekler={[
            { deger: "eski", etiket: f.eski },
            { deger: "yeni", etiket: f.yeni },
          ]}
          defaultValue={filtre.sira}
        />
        <div className="flex gap-2">
          <Button type="submit" className="h-10">
            {f.uygula}
          </Button>
          {suzuldu && (
            <Link href="/koc/inceleme" className={buttonVariants({ variant: "ghost", className: "h-10" })}>
              {f.temizle}
            </Link>
          )}
        </div>
      </Form>

      <p className="text-sm text-muted-foreground tabular-nums" aria-live="polite">
        {tr.inceleme.sayi(gorevler.length)}
      </p>

      {gorevler.length === 0 ? (
        <p className="rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
          {suzuldu ? tr.inceleme.bosFiltre : tr.inceleme.bos}
        </p>
      ) : (
        <ol className="grid gap-2">
          {gorevler.map((g) => {
            const ozet = ozetParcalari(g.teslim);
            return (
              <li key={g.id}>
                <Link
                  href={incelemeAdresi(g.id, filtre)}
                  className="grid gap-1.5 rounded-xl border bg-card p-3 text-card-foreground outline-none hover:bg-muted/50 focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span className="flex flex-wrap items-start justify-between gap-2">
                    <span className="grid min-w-0 gap-0.5">
                      <span className="font-semibold">{g.ogrenci}</span>
                      <span className="text-sm">
                        <span className="font-medium">{dersEtiketi(g)}</span>
                        <span className="text-muted-foreground"> · {kisaGunAy(g.date)}</span>
                      </span>
                    </span>
                    <span className="flex items-center gap-2">
                      <DurumRozeti durum={g.status} />
                      <ChevronRight className="size-4 text-muted-foreground" aria-hidden />
                    </span>
                  </span>
                  <span className="line-clamp-1 text-sm text-muted-foreground">{g.topic ? `${g.topic} – ${g.description}` : g.description}</span>
                  {g.neden && (
                    <span className="line-clamp-2 text-sm">
                      <span className="font-medium">{tr.ogrenci.neden.goster}</span> {g.neden}
                    </span>
                  )}
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground tabular-nums">
                    {ozet.map((p) => (
                      <span key={p} className="text-foreground">
                        {p}
                      </span>
                    ))}
                    {!!g.teslim?.fotografSayisi && (
                      <span className="inline-flex items-center gap-1 text-foreground">
                        <Camera className="size-3.5" aria-hidden />
                        {tr.ogrenci.fotograf.sayi(g.teslim.fotografSayisi)}
                      </span>
                    )}
                    {g.okunmamisYorum > 0 && (
                      <span className="inline-flex items-center gap-1 font-medium text-violet-700 dark:text-violet-300">
                        <MessageSquare className="size-3.5" aria-hidden />
                        {tr.koc.panel.okunmamisYorum(g.okunmamisYorum)}
                      </span>
                    )}
                    {g.student_activity_at && <span>{tr.inceleme.teslimZamani(anMetni(g.student_activity_at, simdi))}</span>}
                  </span>
                </Link>
              </li>
            );
          })}
        </ol>
      )}
    </div>
  );
}
