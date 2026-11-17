"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { tr } from "@/lib/i18n/tr";
import { NEDEN_SINIRI, type OgrenciGorevi } from "@/lib/plan/durum";
import { dersEtiketi } from "@/lib/plan/gorev";

/**
 * "Yapılamadı" nedeni. Hazır nedenlerden birine dokunup Kaydet'e basmak yeterli
 * (Yapılamadı + hazır neden + Kaydet = 3 dokunuş). Üst bileşen her görev için `key` ile yeniden açar.
 */
export function NedenDiyalogu({
  gorev,
  onKapat,
  onKaydet,
}: {
  gorev: OgrenciGorevi | null;
  onKapat: () => void;
  onKaydet: (neden: string) => void;
}) {
  const [metin, setMetin] = useState(gorev?.neden ?? "");
  const temiz = metin.trim();

  return (
    <Dialog open={gorev !== null} onOpenChange={(a) => !a && onKapat()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{tr.ogrenci.neden.baslik}</DialogTitle>
          {gorev && (
            <DialogDescription>
              {dersEtiketi(gorev)} – {gorev.description}
            </DialogDescription>
          )}
        </DialogHeader>
        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            if (temiz) onKaydet(temiz);
          }}
        >
          <div className="flex flex-wrap gap-2">
            {tr.ogrenci.neden.hazir.map((h) => (
              <button
                key={h}
                type="button"
                aria-pressed={temiz === h}
                onClick={() => setMetin(h)}
                className="min-h-10 rounded-full border px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
              >
                {h}
              </button>
            ))}
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="neden">{tr.ogrenci.neden.etiket}</Label>
            <Textarea
              id="neden"
              value={metin}
              onChange={(e) => setMetin(e.target.value)}
              maxLength={NEDEN_SINIRI}
              placeholder={tr.ogrenci.neden.yerTutucu}
              aria-describedby="neden-ipucu"
            />
            <p id="neden-ipucu" className="text-xs text-muted-foreground">
              {tr.ogrenci.neden.aciklama}
            </p>
          </div>
          <DialogFooter>
            <DialogClose render={<Button variant="outline" className="h-10" />}>{tr.ortak.vazgec}</DialogClose>
            <Button type="submit" className="h-10" disabled={!temiz}>
              {tr.ogrenci.neden.kaydet}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
