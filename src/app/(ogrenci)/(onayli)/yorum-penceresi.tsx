"use client";

import { MessageSquare } from "lucide-react";
import { useState } from "react";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { YorumBolumu } from "@/components/yorum/yorum-bolumu";
import { tr } from "@/lib/i18n/tr";
import { kisaGunAy } from "@/lib/tarih/bicim";
import type { Tarih } from "@/lib/tarih/hafta";

/** Görevin yorumları (telefonda alttan açılır). Açılınca koçun yorumları okundu sayılır. */
export function YorumPenceresi({
  gorevId,
  aciklama,
  onKapat,
}: {
  gorevId: string;
  /** "TYT · Matematik – Problemler" */
  aciklama: string;
  onKapat: () => void;
}) {
  return (
    <Dialog open onOpenChange={(a) => !a && onKapat()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto max-sm:top-auto max-sm:bottom-0 max-sm:max-w-full max-sm:translate-y-0 max-sm:rounded-b-none sm:max-w-lg max-sm:pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <DialogHeader>
          <DialogTitle>{tr.yorum.baslik}</DialogTitle>
          <DialogDescription>{aciklama}</DialogDescription>
        </DialogHeader>
        <YorumBolumu gorevId={gorevId} rol="student" />
      </DialogContent>
    </Dialog>
  );
}

/** Kartın altındaki "Yorumlar (3) · 1 yeni" düğmesi. */
export function YorumDugmesi({ sayi, yeni, onAc }: { sayi: number; yeni: number; onAc: () => void }) {
  return (
    <button
      type="button"
      onClick={onAc}
      className="-mx-1 flex min-h-10 items-center gap-2 rounded-lg px-1 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <MessageSquare className="size-4 shrink-0 text-muted-foreground" aria-hidden />
      <span className="font-medium text-primary">{tr.yorum.dugme(sayi)}</span>
      {yeni > 0 && (
        <span className="rounded-full bg-violet-600 px-2 py-0.5 text-xs font-medium text-white tabular-nums dark:bg-violet-500">
          {tr.yorum.yeni(yeni)}
        </span>
      )}
    </button>
  );
}

/**
 * "Bugün" ekranının üstündeki bant: koçun yeni yorumları. Kilitli eski görevlere yazılanlar dahil;
 * dokununca yorumlar burada açılır (görevin gününe gitmek gerekmez).
 */
export function YeniYorumBandi({ gorevler }: { gorevler: { gorevId: string; tarih: Tarih; ders: string; sayi: number }[] }) {
  const [acik, setAcik] = useState<{ gorevId: string; aciklama: string } | null>(null);
  const toplam = gorevler.reduce((t, g) => t + g.sayi, 0);
  if (!toplam && !acik) return null;

  return (
    <section
      aria-labelledby="yeni-yorum-baslik"
      className="grid gap-2 rounded-xl border border-violet-300 bg-violet-50/70 p-3 dark:border-violet-800 dark:bg-violet-950/30"
    >
      {toplam > 0 && (
        <>
          <h2 id="yeni-yorum-baslik" className="flex items-center gap-2 text-sm font-semibold">
            <MessageSquare className="size-4" aria-hidden />
            {tr.ogrenci.bugun.yeniYorumlar(toplam)}
          </h2>
          <ul className="grid gap-1">
            {gorevler.map((g) => {
              const aciklama = `${g.ders} · ${kisaGunAy(g.tarih)}`;
              return (
                <li key={g.gorevId}>
                  <button
                    type="button"
                    onClick={() => setAcik({ gorevId: g.gorevId, aciklama })}
                    className="flex min-h-10 w-full items-center justify-between gap-2 rounded-lg bg-background px-3 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    <span className="truncate">{aciklama}</span>
                    <span className="shrink-0 rounded-full bg-violet-600 px-2 py-0.5 text-xs font-medium text-white tabular-nums dark:bg-violet-500">
                      {tr.yorum.yeni(g.sayi)}
                    </span>
                  </button>
                </li>
              );
            })}
          </ul>
        </>
      )}
      {acik && <YorumPenceresi gorevId={acik.gorevId} aciklama={acik.aciklama} onKapat={() => setAcik(null)} />}
    </section>
  );
}
