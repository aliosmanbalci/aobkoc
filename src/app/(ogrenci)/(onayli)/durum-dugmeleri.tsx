"use client";

import { cn } from "cn";
import { DURUM_GORUNUMU } from "@/components/plan/gorev-gorunumu";
import { tr } from "@/lib/i18n/tr";
import { ISARETLER, type GorevDurumu } from "@/lib/plan/durum";

/**
 * Tamamlandı / Kısmen / Yapılamadı düğmeleri (kartta ve ayrıntı penceresinde aynı).
 * Seçili düğmeye tekrar dokunmak "Bekliyor"a döndürmek içindir; bunu üst bileşen karar verir.
 * `tamamlandiPasif`: fotoğraf isteyen görevde fotoğraf yokken "Tamamlandı" seçilemez (seçiliyse geri alınabilir).
 */
export function DurumDugmeleri({
  secili,
  tamamlandiPasif,
  onSec,
}: {
  secili: GorevDurumu;
  tamamlandiPasif: boolean;
  onSec: (durum: GorevDurumu) => void;
}) {
  return (
    <div role="group" aria-label={tr.ogrenci.dugme.etiket} className="grid grid-cols-3 gap-2">
      {ISARETLER.map((d) => {
        const g = DURUM_GORUNUMU[d];
        const bu = secili === d;
        return (
          <button
            key={d}
            type="button"
            aria-pressed={bu}
            disabled={d === "tamamlandi" && tamamlandiPasif && !bu}
            onClick={() => onSec(d)}
            className={cn(
              "flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg border px-1 text-xs font-medium transition-colors outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-45",
              bu ? g.dolu : "bg-background hover:bg-muted dark:bg-input/30",
            )}
          >
            <g.simge className={cn("size-5", !bu && g.yazi)} aria-hidden />
            {tr.ogrenci.dugme[d]}
          </button>
        );
      })}
    </div>
  );
}
