import { Circle, CircleAlert, CircleCheck, CircleDashed, Minus, type LucideIcon } from "lucide-react";
import { cn } from "cn";
import { DURUM_GORUNUMU } from "@/components/plan/gorev-gorunumu";
import { tr } from "@/lib/i18n/tr";
import type { GorevDurumu, GunDurumu } from "@/lib/plan/durum";

const ROZET = "inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium";

/** Görevin durumu: renk + simge + ad. */
export function DurumRozeti({ durum, className }: { durum: GorevDurumu; className?: string }) {
  const g = DURUM_GORUNUMU[durum];
  return (
    <span className={cn(ROZET, g.rozet, className)}>
      <g.simge className="size-3.5" aria-hidden />
      {tr.secenekler.gorevDurumu[durum]}
    </span>
  );
}

const GUN: Record<GunDurumu, { simge: LucideIcon; sinif: string }> = {
  tamam: { simge: CircleCheck, sinif: DURUM_GORUNUMU.tamamlandi.rozet },
  devam: { simge: CircleDashed, sinif: DURUM_GORUNUMU.kismen.rozet },
  kismen: { simge: CircleDashed, sinif: DURUM_GORUNUMU.kismen.rozet },
  geride: { simge: CircleAlert, sinif: DURUM_GORUNUMU.yapilamadi.rozet },
  bekliyor: { simge: Circle, sinif: DURUM_GORUNUMU.bekliyor.rozet },
  bos: { simge: Minus, sinif: DURUM_GORUNUMU.bekliyor.rozet },
};

/** Hafta ekranında günün özeti: renk + simge + ad (+ "3/5"). */
export function GunDurumuRozeti({ durum, sayi }: { durum: GunDurumu; sayi?: string }) {
  const g = GUN[durum];
  return (
    <span className={cn(ROZET, g.sinif)}>
      <g.simge className="size-3.5" aria-hidden />
      {tr.ogrenci.gunDurumu[durum]}
      {sayi && <span className="tabular-nums">· {sayi}</span>}
    </span>
  );
}
