"use client";

import { ChevronLeft, ChevronRight, ImageOff, X } from "lucide-react";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { tr } from "@/lib/i18n/tr";
import type { Fotograf } from "@/lib/teslim/fotograf";

const t = tr.ogrenci.fotograf;

/**
 * Tam ekran fotoğraf gösterimi (koç ve öğrenci ortak): ileri/geri düğmeleri, klavye okları ve
 * telefonda parmakla sağa/sola kaydırma. Alt kısım (ör. öğrencinin "Sil" düğmesi) `children` ile verilir.
 */
export function TamEkranFotograf({
  fotograflar,
  sira,
  onSira,
  onKapat,
  children,
}: {
  fotograflar: Fotograf[];
  sira: number;
  onSira: (sira: number) => void;
  onKapat: () => void;
  children?: React.ReactNode;
}) {
  const dokunus = useRef<number | null>(null);
  const f = fotograflar[sira];
  if (!f) return null;
  const toplam = fotograflar.length;
  const git = (yeni: number) => onSira((yeni + toplam) % toplam);

  return (
    <Dialog open onOpenChange={(a) => !a && onKapat()}>
      <DialogContent
        className="flex h-[100dvh] max-h-none w-full max-w-none flex-col gap-3 rounded-none bg-black p-3 pt-[max(0.75rem,env(safe-area-inset-top))] pb-[max(0.75rem,env(safe-area-inset-bottom))] text-white ring-0 sm:h-[90dvh] sm:max-w-3xl sm:rounded-xl sm:p-3"
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") git(sira - 1);
          if (e.key === "ArrowRight") git(sira + 1);
        }}
        showCloseButton={false}
      >
        <div className="flex items-center justify-between gap-2">
          <DialogTitle className="text-sm text-white tabular-nums">{t.sayac(sira + 1, toplam)}</DialogTitle>
          <Button type="button" variant="ghost" size="icon" className="text-white hover:bg-white/15" onClick={onKapat}>
            <X />
            <span className="sr-only">{tr.ortak.kapat}</span>
          </Button>
        </div>

        <div
          className="relative flex min-h-0 flex-1 touch-pan-y items-center justify-center"
          onTouchStart={(e) => {
            dokunus.current = e.touches[0]?.clientX ?? null;
          }}
          onTouchEnd={(e) => {
            const bas = dokunus.current;
            const son = e.changedTouches[0]?.clientX;
            dokunus.current = null;
            if (bas == null || son == null || toplam < 2) return;
            if (son - bas > 50) git(sira - 1);
            else if (bas - son > 50) git(sira + 1);
          }}
        >
          {f.url ? (
            // eslint-disable-next-line @next/next/no-img-element -- kısa süreli imzalı bağlantı; next/image önbelleğinden geçmemeli
            <img src={f.url} alt={t.onizleme(sira + 1)} className="max-h-full max-w-full object-contain" />
          ) : (
            <p className="text-sm">{t.yuklenemedi}</p>
          )}
          {toplam > 1 && (
            <>
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                className="absolute left-0 rounded-full bg-black/50 text-white hover:bg-black/70"
                onClick={() => git(sira - 1)}
              >
                <ChevronLeft />
                <span className="sr-only">{t.onceki}</span>
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-lg"
                className="absolute right-0 rounded-full bg-black/50 text-white hover:bg-black/70"
                onClick={() => git(sira + 1)}
              >
                <ChevronRight />
                <span className="sr-only">{t.sonraki}</span>
              </Button>
            </>
          )}
        </div>

        {children}
      </DialogContent>
    </Dialog>
  );
}

/** Salt okunur küçük önizlemeler; dokununca tam ekran açılır (koçun inceleme ekranı). Koç fotoğraf ekleyemez/silemez. */
export function FotografGalerisi({ fotograflar }: { fotograflar: Fotograf[] }) {
  const [acik, setAcik] = useState<number | null>(null);
  return (
    <>
      <ul className="grid grid-cols-3 gap-2 sm:grid-cols-5">
        {fotograflar.map((f, i) => (
          <li key={f.id}>
            <button
              type="button"
              onClick={() => setAcik(i)}
              aria-label={t.buyut(i + 1)}
              className="block aspect-square w-full overflow-hidden rounded-lg border bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {f.url ? (
                // eslint-disable-next-line @next/next/no-img-element -- kısa süreli imzalı bağlantı
                <img src={f.url} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
              ) : (
                <ImageOff className="m-auto size-5 text-muted-foreground" aria-hidden />
              )}
            </button>
          </li>
        ))}
      </ul>
      {acik !== null && (
        <TamEkranFotograf fotograflar={fotograflar} sira={acik} onSira={setAcik} onKapat={() => setAcik(null)} />
      )}
    </>
  );
}
