"use client";

import { BookMarked, Camera, Lock, Target } from "lucide-react";
import { cn } from "cn";
import { HataMesaji } from "@/components/form";
import { DurumRozeti } from "@/components/plan/durum-rozetleri";
import { DURUM_GORUNUMU, INCELEME_SIMGESI, TUR_SIMGESI } from "@/components/plan/gorev-gorunumu";
import { tr } from "@/lib/i18n/tr";
import { ISARETLER, type GorevDurumu, type OgrenciGorevi } from "@/lib/plan/durum";
import { dersEtiketi } from "@/lib/plan/gorev";

/**
 * Öğrencinin görev kartı. Durum tek dokunuşla işaretlenir (Yapılamadı neden penceresini açar);
 * seçili duruma tekrar dokunmak görevi "Bekliyor"a döndürür. Kilitli görev salt okunurdur.
 */
export function GorevKarti({
  gorev,
  kilitli,
  ustEtiket,
  hata,
  onSec,
  onNedenDuzenle,
}: {
  gorev: OgrenciGorevi;
  kilitli: boolean;
  /** Ör. "Dün · Pazartesi" (Geride kalanlar bölümünde) */
  ustEtiket?: string;
  hata?: string;
  onSec: (durum: GorevDurumu) => void;
  onNedenDuzenle: () => void;
}) {
  const TurSimgesi = TUR_SIMGESI[gorev.type];
  const IncelemeSimgesi = gorev.review_status ? INCELEME_SIMGESI[gorev.review_status] : null;
  const hedef = [
    gorev.target_questions != null ? tr.plan.soru(gorev.target_questions) : null,
    gorev.target_minutes != null ? tr.plan.dakika(gorev.target_minutes) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const baslikId = `gorev-${gorev.id}`;
  const fotografBekleniyor = gorev.photo_required && gorev.status !== "tamamlandi";

  return (
    <article aria-labelledby={baslikId} className="grid gap-3 rounded-xl border bg-card p-4 text-card-foreground shadow-xs">
      <div className="grid gap-1">
        {ustEtiket && <p className="text-xs font-medium text-muted-foreground">{ustEtiket}</p>}
        <h3 id={baslikId} className="leading-tight font-semibold">
          {dersEtiketi(gorev)}
        </h3>
        {gorev.topic && <p className="text-sm leading-tight font-medium text-muted-foreground">{gorev.topic}</p>}
        <p className="text-sm leading-snug whitespace-pre-line">{gorev.description}</p>
        <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <TurSimgesi className="size-3.5" aria-hidden />
            {tr.secenekler.gorevTuru[gorev.type]}
          </span>
          {hedef && (
            <span className="inline-flex items-center gap-1">
              <Target className="size-3.5" aria-hidden />
              {hedef}
            </span>
          )}
          {gorev.resource && (
            <span className="inline-flex min-w-0 items-center gap-1">
              <BookMarked className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{gorev.resource}</span>
            </span>
          )}
          {gorev.photo_required && (
            <span className="inline-flex items-center gap-1 font-medium text-foreground">
              <Camera className="size-3.5" aria-hidden />
              {tr.ogrenci.fotograf.gerekli}
            </span>
          )}
          {gorev.review_status && IncelemeSimgesi && (
            <span className="inline-flex items-center gap-1 font-medium text-foreground">
              <IncelemeSimgesi className="size-3.5" aria-hidden />
              {tr.secenekler.incelemeDurumu[gorev.review_status]}
            </span>
          )}
        </p>
      </div>

      {kilitli ? (
        <div className="grid gap-2">
          <DurumRozeti durum={gorev.status} className="justify-self-start" />
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <Lock className="mt-px size-3.5 shrink-0" aria-hidden />
            {tr.ogrenci.kilitli}
          </p>
        </div>
      ) : (
        <div role="group" aria-label={tr.ogrenci.dugme.etiket} className="grid grid-cols-3 gap-2">
          {ISARETLER.map((d) => {
            const g = DURUM_GORUNUMU[d];
            const secili = gorev.status === d;
            // Fotoğraf yüklenene kadar (6. adım) zorunlu görev tamamlanamaz; seçiliyse geri alınabilir.
            const pasif = d === "tamamlandi" && gorev.photo_required && !secili;
            return (
              <button
                key={d}
                type="button"
                aria-pressed={secili}
                disabled={pasif}
                onClick={() => onSec(d)}
                className={cn(
                  "flex min-h-14 flex-col items-center justify-center gap-1 rounded-lg border px-1 text-xs font-medium transition-colors outline-none select-none focus-visible:ring-3 focus-visible:ring-ring/50 active:translate-y-px disabled:cursor-not-allowed disabled:opacity-45",
                  secili ? g.dolu : "bg-background hover:bg-muted dark:bg-input/30",
                )}
              >
                <g.simge className={cn("size-5", !secili && g.yazi)} aria-hidden />
                {tr.ogrenci.dugme[d]}
              </button>
            );
          })}
        </div>
      )}

      {gorev.status === "yapilamadi" && gorev.neden && (
        <p className="text-sm">
          <span className="font-medium">{tr.ogrenci.neden.goster}</span> {gorev.neden}
          {!kilitli && (
            <>
              {" "}
              <button
                type="button"
                onClick={onNedenDuzenle}
                className="rounded font-medium text-primary underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {tr.ogrenci.neden.duzenle}
              </button>
            </>
          )}
        </p>
      )}

      {!kilitli && fotografBekleniyor && (
        <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
          <Camera className="mt-px size-3.5 shrink-0" aria-hidden />
          {tr.ogrenci.fotograf.yakinda}
        </p>
      )}

      <HataMesaji>{hata}</HataMesaji>
    </article>
  );
}
