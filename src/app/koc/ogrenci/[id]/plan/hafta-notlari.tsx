"use client";

import { CircleCheck, Eye, Lock, type LucideIcon } from "lucide-react";
import { cn } from "cn";
import { HataMesaji } from "@/components/form";
import { useFormEylemi } from "@/components/form-eylemi";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { tr } from "@/lib/i18n/tr";
import { SINIR } from "@/lib/plan/gorev";
import type { Tarih } from "@/lib/tarih/hafta";
import { hedefleriKaydet, ozelNotuKaydet, type NotDurumu } from "./actions";

/**
 * Görüşme notları: haftalık hedefler (öğrenci görür) ve koçun özel notu (öğrenci asla görmez).
 * İkisi farklı renk, simge ve kenarlıkla ayrılır.
 */
export function HaftaNotlari({
  ogrenciId,
  basi,
  hedefler,
  ozelNot,
  kimlikEki = "",
}: {
  ogrenciId: string;
  basi: Tarih;
  hedefler: string;
  ozelNot: string;
  /** Aynı sayfada birden çok hafta varsa (Görüşme notları) alan kimlikleri tekil olsun. */
  kimlikEki?: string;
}) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <NotKutusu
        id={`hedefler${kimlikEki}`}
        eylem={hedefleriKaydet.bind(null, ogrenciId, basi)}
        deger={hedefler}
        baslik={tr.plan.notlar.hedefBaslik}
        rozet={tr.plan.notlar.hedefRozet}
        ipucu={tr.plan.notlar.hedefIpucu}
        yerTutucu={tr.plan.notlar.hedefYerTutucu}
        simge={Eye}
        sinif="border-sky-300 bg-sky-50/60 dark:border-sky-800 dark:bg-sky-950/30"
        rozetSinifi="bg-sky-100 text-sky-800 dark:bg-sky-900 dark:text-sky-200"
      />
      <NotKutusu
        id={`ozel-not${kimlikEki}`}
        eylem={ozelNotuKaydet.bind(null, ogrenciId, basi)}
        deger={ozelNot}
        baslik={tr.plan.notlar.ozelBaslik}
        rozet={tr.plan.notlar.ozelRozet}
        ipucu={tr.plan.notlar.ozelIpucu}
        yerTutucu={tr.plan.notlar.ozelYerTutucu}
        simge={Lock}
        sinif="border-2 border-dashed border-violet-400 bg-violet-50/60 dark:border-violet-700 dark:bg-violet-950/30"
        rozetSinifi="bg-violet-100 text-violet-800 dark:bg-violet-900 dark:text-violet-200"
      />
    </div>
  );
}

function NotKutusu({
  id,
  eylem,
  deger,
  baslik,
  rozet,
  ipucu,
  yerTutucu,
  simge: Simge,
  sinif,
  rozetSinifi,
}: {
  id: string;
  eylem: (onceki: NotDurumu, formData: FormData) => Promise<NotDurumu>;
  deger: string;
  baslik: string;
  rozet: string;
  ipucu: string;
  yerTutucu: string;
  simge: LucideIcon;
  sinif: string;
  rozetSinifi: string;
}) {
  const [durum, onSubmit, bekliyor] = useFormEylemi<NotDurumu>(eylem, {});

  return (
    <form onSubmit={onSubmit} className={cn("grid gap-2 rounded-xl border p-3", sinif)}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Label htmlFor={id} className="flex items-center gap-2 text-sm font-semibold">
          <Simge className="size-4" aria-hidden />
          {baslik}
        </Label>
        <span className={cn("inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium", rozetSinifi)}>
          <Simge className="size-3" aria-hidden />
          {rozet}
        </span>
      </div>
      <Textarea
        id={id}
        name="metin"
        defaultValue={deger}
        maxLength={SINIR.not}
        placeholder={yerTutucu}
        aria-describedby={`${id}-ipucu`}
        className="min-h-20 bg-background"
      />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p id={`${id}-ipucu`} className="text-xs text-muted-foreground">
          {ipucu}
        </p>
        <div className="flex items-center gap-2">
          {durum.kaydedildi && !bekliyor && (
            <span role="status" className="inline-flex items-center gap-1 text-xs text-green-700 dark:text-green-400">
              <CircleCheck className="size-3.5" aria-hidden />
              {tr.ortak.kaydedildi}
            </span>
          )}
          <Button type="submit" size="sm" variant="outline" disabled={bekliyor}>
            {bekliyor ? tr.ortak.kaydediliyor : tr.ortak.kaydet}
          </Button>
        </div>
      </div>
      <HataMesaji>{durum.hata}</HataMesaji>
    </form>
  );
}
