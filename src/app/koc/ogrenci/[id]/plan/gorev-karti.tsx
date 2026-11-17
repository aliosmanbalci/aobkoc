"use client";

import {
  BookMarked,
  Camera,
  Copy,
  Ellipsis,
  MoveRight,
  Paperclip,
  Pencil,
  Target,
  Trash2,
} from "lucide-react";
import { cn } from "cn";
import { DURUM_GORUNUMU, INCELEME_SIMGESI, TUR_SIMGESI } from "@/components/plan/gorev-gorunumu";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { tr } from "@/lib/i18n/tr";
import { dersEtiketi, type Gorev } from "@/lib/plan/gorev";

export type KartIslemleri = {
  duzenle: () => void;
  tasi: () => void;
  kopyala: () => void;
  sil: () => void;
};

/** Plan ızgarasındaki görev kartı: ders, konu, açıklama, tür, hedef, kaynak. */
export function GorevKarti({
  gorev,
  islemler,
  className,
  ...props
}: React.ComponentProps<"div"> & { gorev: Gorev; islemler?: KartIslemleri }) {
  const TurSimgesi = TUR_SIMGESI[gorev.type];
  const hedef = [
    gorev.target_questions != null ? tr.plan.soru(gorev.target_questions) : null,
    gorev.target_minutes != null ? tr.plan.dakika(gorev.target_minutes) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const durum = gorev.status !== "bekliyor" ? DURUM_GORUNUMU[gorev.status] : null;
  const IncelemeSimgesi = gorev.review_status ? INCELEME_SIMGESI[gorev.review_status] : null;

  return (
    <div
      className={cn(
        "relative rounded-lg border bg-card text-xs text-card-foreground shadow-xs transition-shadow",
        className,
      )}
      {...props}
    >
      <button
        type="button"
        onClick={islemler?.duzenle}
        className="grid w-full gap-1 rounded-lg p-2 pr-8 text-left outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <span className="text-sm leading-tight font-medium">{dersEtiketi(gorev)}</span>
        {gorev.topic && <span className="leading-tight font-medium text-muted-foreground">{gorev.topic}</span>}
        <span className="line-clamp-2 leading-snug">{gorev.description}</span>
        <span className="flex flex-wrap gap-x-2 gap-y-0.5 text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <TurSimgesi className="size-3" aria-hidden />
            {tr.secenekler.gorevTuru[gorev.type]}
          </span>
          {hedef && (
            <span className="inline-flex items-center gap-1">
              <Target className="size-3" aria-hidden />
              {hedef}
            </span>
          )}
          {gorev.resource && (
            <span className="inline-flex min-w-0 items-center gap-1">
              <BookMarked className="size-3 shrink-0" aria-hidden />
              <span className="truncate">{gorev.resource}</span>
            </span>
          )}
          {gorev.photo_required && (
            <span className="inline-flex items-center gap-1" title={tr.plan.fotografZorunlu}>
              <Camera className="size-3" aria-hidden />
              <span className="sr-only">{tr.plan.fotografZorunlu}</span>
            </span>
          )}
        </span>
        {(durum || IncelemeSimgesi || gorev.teslimVar || gorev.repeated_from) && (
          <span className="flex flex-wrap gap-1">
            {gorev.repeated_from && (
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-1.5 py-0.5">
                <INCELEME_SIMGESI.tekrar_et className="size-3" aria-hidden />
                {tr.plan.tekrar}
              </span>
            )}
            {durum && (
              <span className={cn("inline-flex items-center gap-1 rounded-full px-1.5 py-0.5", durum.rozet)}>
                <durum.simge className="size-3" aria-hidden />
                {tr.secenekler.gorevDurumu[gorev.status]}
              </span>
            )}
            {gorev.review_status && IncelemeSimgesi && (
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-1.5 py-0.5">
                <IncelemeSimgesi className="size-3" aria-hidden />
                {tr.secenekler.incelemeDurumu[gorev.review_status]}
              </span>
            )}
            {gorev.teslimVar && (
              <span className="inline-flex items-center gap-1 rounded-full bg-muted px-1.5 py-0.5">
                <Paperclip className="size-3" aria-hidden />
                {tr.plan.teslimVar}
              </span>
            )}
          </span>
        )}
      </button>
      {islemler && (
        <DropdownMenu>
          <DropdownMenuTrigger
            render={<Button variant="ghost" size="icon-sm" className="absolute top-1 right-1" />}
            aria-label={tr.plan.menu.ac}
          >
            <Ellipsis aria-hidden />
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end" className="w-auto min-w-48">
            <DropdownMenuItem onClick={islemler.duzenle}>
              <Pencil aria-hidden />
              {tr.plan.menu.duzenle}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={islemler.tasi}>
              <MoveRight aria-hidden />
              {tr.plan.menu.tasi}
            </DropdownMenuItem>
            <DropdownMenuItem onClick={islemler.kopyala}>
              <Copy aria-hidden />
              {tr.plan.menu.kopyala}
            </DropdownMenuItem>
            <DropdownMenuSeparator />
            <DropdownMenuItem variant="destructive" onClick={islemler.sil}>
              <Trash2 aria-hidden />
              {tr.plan.menu.sil}
            </DropdownMenuItem>
          </DropdownMenuContent>
        </DropdownMenu>
      )}
    </div>
  );
}
