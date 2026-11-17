"use client";

import { CalendarClock, CircleAlert } from "lucide-react";
import { useState, useTransition } from "react";
import { BasariMesaji, HataMesaji } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { tr } from "@/lib/i18n/tr";
import { sinavTarihiOzeti, uygulamaPlani, type UygulamaKapsami } from "@/lib/koc/sinav-tarihi";
import { gunAyYil } from "@/lib/tarih/bicim";
import { tarihGecerli, type Tarih } from "@/lib/tarih/hafta";
import { sinavTarihiUygula } from "./actions";

const t = tr.koc.sinavTarihi;

/**
 * Koç panelinde "YKS tarihi": aktif öğrencilerin sınav tarihlerinin özeti ve tek seferde hepsine uygulama.
 * Farklı tarihi olan öğrenci varsa üzerine yazmadan önce sorulur. `tarihler`: arşivde olmayan öğrencilerinki.
 */
export function SinavTarihiKarti({ tarihler }: { tarihler: (Tarih | null)[] }) {
  const ozet = sinavTarihiOzeti(tarihler);
  const [acik, setAcik] = useState(false);
  const [mesaj, setMesaj] = useState<string>();
  if (!ozet.toplam) return null;

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border p-4">
      <div className="grid gap-1">
        <p className="flex items-center gap-2 text-sm font-medium">
          <CalendarClock className="size-4" aria-hidden />
          {t.baslik}
        </p>
        {ozet.ortak ? (
          <p className="text-sm text-muted-foreground">{t.hepsinde(gunAyYil(ozet.ortak))}</p>
        ) : ozet.bos > 0 ? (
          <p className="flex items-center gap-1.5 text-sm text-amber-800 dark:text-amber-300">
            <CircleAlert className="size-4 shrink-0" aria-hidden />
            {t.eksik(ozet.bos)}
          </p>
        ) : (
          <p className="text-sm text-muted-foreground">{t.karisik}</p>
        )}
        {mesaj && <BasariMesaji>{mesaj}</BasariMesaji>}
      </div>
      <Button
        variant="outline"
        size="sm"
        className="h-9"
        onClick={() => {
          setMesaj(undefined);
          setAcik(true);
        }}
      >
        {t.ayarla}
      </Button>
      {acik && (
        <TarihPenceresi
          tarihler={tarihler}
          baslangic={ozet.ortak ?? enSik(tarihler) ?? ""}
          onKapat={() => setAcik(false)}
          onBitti={(n) => {
            setAcik(false);
            setMesaj(t.uygulandi(n));
          }}
        />
      )}
    </div>
  );
}

/** En çok öğrencide kayıtlı tarih (pencere bununla açılır). */
function enSik(tarihler: (Tarih | null)[]): Tarih | null {
  const sayac = new Map<Tarih, number>();
  for (const x of tarihler) if (x) sayac.set(x, (sayac.get(x) ?? 0) + 1);
  return [...sayac].sort((a, b) => b[1] - a[1])[0]?.[0] ?? null;
}

function TarihPenceresi({
  tarihler,
  baslangic,
  onKapat,
  onBitti,
}: {
  tarihler: (Tarih | null)[];
  baslangic: string;
  onKapat: () => void;
  onBitti: (guncellenen: number) => void;
}) {
  const [tarih, setTarih] = useState(baslangic);
  const [hata, setHata] = useState<string>();
  const [bekliyor, baslat] = useTransition();
  const gecerli = tarihGecerli(tarih);
  const plan = gecerli ? uygulamaPlani(tarihler, tarih) : null;

  function uygula(kapsam: UygulamaKapsami) {
    if (!gecerli) return setHata(t.tarihSec);
    setHata(undefined);
    baslat(async () => {
      const s = await sinavTarihiUygula(tarih, kapsam);
      if (s.hata) setHata(s.hata);
      else onBitti(s.guncellenen ?? 0);
    });
  }

  return (
    <Dialog open onOpenChange={(a) => !a && !bekliyor && onKapat()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t.ayarla}</DialogTitle>
          <DialogDescription>{t.pencereAciklama}</DialogDescription>
        </DialogHeader>
        <div className="grid gap-1.5">
          <Label htmlFor="topluSinavTarihi">{t.tarih}</Label>
          <Input
            id="topluSinavTarihi"
            type="date"
            value={tarih}
            onChange={(e) => setTarih(e.target.value)}
            className="h-10"
          />
        </div>
        {plan && plan.farkli > 0 && (
          <p className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-950 dark:bg-amber-950/40 dark:text-amber-100">
            <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
            {t.farkli(plan.farkli)}
          </p>
        )}
        {plan && plan.bos === 0 && plan.farkli === 0 && <p className="text-sm text-muted-foreground">{t.zatenAyni}</p>}
        <HataMesaji>{hata}</HataMesaji>
        <DialogFooter>
          <Button variant="outline" onClick={onKapat} disabled={bekliyor}>
            {tr.ortak.vazgec}
          </Button>
          {!plan ? (
            <Button onClick={() => uygula("bos")} disabled={bekliyor}>
              {tr.ortak.kaydet}
            </Button>
          ) : plan.farkli === 0 ? (
            plan.bos > 0 && (
              <Button onClick={() => uygula("bos")} disabled={bekliyor}>
                {bekliyor ? tr.ortak.kaydediliyor : t.uygula(plan.bos)}
              </Button>
            )
          ) : (
            <>
              {plan.bos > 0 && (
                <Button variant="outline" onClick={() => uygula("bos")} disabled={bekliyor}>
                  {t.boslara(plan.bos)}
                </Button>
              )}
              <Button onClick={() => uygula("hepsi")} disabled={bekliyor}>
                {bekliyor ? tr.ortak.kaydediliyor : t.hepsine(plan.bos + plan.farkli)}
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
