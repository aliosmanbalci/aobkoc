"use client";

import { Camera, ChevronLeft, ChevronRight, ImageOff, LoaderCircle, RotateCw, Trash2, X } from "lucide-react";
import { useState, useTransition } from "react";
import { HataMesaji } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { tr } from "@/lib/i18n/tr";
import type { Fotograf } from "@/lib/teslim/fotograf";
import { FOTOGRAF_SINIRI } from "@/lib/teslim/kurallar";
import { fotografSil } from "./eylemler";
import type { FotografYukleme, YuklemeOgesi } from "./fotograf-yukleme";

const t = tr.ogrenci.fotograf;

/** Yüklenmekte olan (veya yüklenemeyen) fotoğraflar: aşama, ilerleme çubuğu, Tekrar dene / Kaldır. */
export function YuklemeListesi({ yukleme }: { yukleme: FotografYukleme }) {
  if (!yukleme.kuyruk.length && !yukleme.uyari) return null;
  return (
    <div className="grid gap-2">
      {yukleme.uyari && <p className="text-xs text-muted-foreground">{yukleme.uyari}</p>}
      {yukleme.kuyruk.length > 0 && (
        <ul className="grid gap-2" aria-live="polite">
          {yukleme.kuyruk.map((o) => (
            <YuklemeSatiri key={o.id} oge={o} onTekrar={() => yukleme.tekrarDene(o.id)} onKaldir={() => yukleme.kaldir(o.id)} />
          ))}
        </ul>
      )}
    </div>
  );
}

function YuklemeSatiri({ oge, onTekrar, onKaldir }: { oge: YuklemeOgesi; onTekrar: () => void; onKaldir: () => void }) {
  const metin =
    oge.asama === "hata"
      ? oge.hata
      : oge.asama === "yukleniyor"
        ? t.yukleniyor(oge.yuzde)
        : oge.asama === "kaydediliyor"
          ? t.kaydediliyor
          : t.sikistiriliyor;
  const yuzde = oge.asama === "sikistiriliyor" || oge.asama === "sirada" ? 0 : oge.yuzde;

  return (
    <li className="grid gap-1.5 rounded-lg border p-2.5 text-xs">
      <div className="flex items-start gap-2">
        {oge.asama === "hata" ? (
          <ImageOff className="mt-px size-4 shrink-0 text-red-700 dark:text-red-400" aria-hidden />
        ) : (
          <LoaderCircle className="mt-px size-4 shrink-0 animate-spin text-muted-foreground" aria-hidden />
        )}
        <span className={oge.asama === "hata" ? "text-red-700 dark:text-red-400" : "text-muted-foreground"}>{metin}</span>
      </div>
      {oge.asama !== "hata" ? (
        <div
          role="progressbar"
          aria-label={metin}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={yuzde}
          className="h-1.5 overflow-hidden rounded-full bg-muted"
        >
          <div className="h-full rounded-full bg-primary transition-[width]" style={{ width: `${yuzde}%` }} />
        </div>
      ) : (
        <div className="flex gap-2">
          <Button type="button" size="sm" variant="outline" className="h-8" onClick={onTekrar}>
            <RotateCw aria-hidden />
            {t.tekrarDene}
          </Button>
          <Button type="button" size="sm" variant="ghost" className="h-8" onClick={onKaldir}>
            <X aria-hidden />
            {t.vazgec}
          </Button>
        </div>
      )}
    </li>
  );
}

/** "Fotoğraf ekle" düğmesi; dokununca telefonun kendi menüsü açılır (Fotoğraf Çek / Arşiv). */
export function FotografEkleDugmesi({
  onSec,
  disabled,
  className,
  sayac,
}: {
  onSec: () => void;
  disabled?: boolean;
  className?: string;
  /** "3 / 10" */
  sayac?: string;
}) {
  return (
    <Button type="button" variant="outline" className={className ?? "h-10"} disabled={disabled} onClick={onSec}>
      <Camera aria-hidden />
      {t.ekle}
      {sayac && <span className="text-muted-foreground tabular-nums">({sayac})</span>}
    </Button>
  );
}

/**
 * Ayrıntı penceresindeki fotoğraf bölümü: küçük önizlemeler (dokununca büyür), ekleme düğmesi, yükleme ilerlemesi.
 */
export function FotografBolumu({
  fotograflar,
  okunuyor,
  kilitli,
  yukleme,
  onSec,
}: {
  fotograflar: Fotograf[] | null;
  okunuyor: boolean;
  kilitli: boolean;
  yukleme: FotografYukleme;
  onSec: () => void;
}) {
  const [acik, setAcik] = useState<number | null>(null);
  const sayi = fotograflar?.length ?? 0;
  const dolu = sayi + yukleme.kuyruk.length >= FOTOGRAF_SINIRI;

  return (
    <section className="grid gap-2" aria-labelledby="fotograflar-baslik">
      <div className="flex items-center justify-between gap-2">
        <h3 id="fotograflar-baslik" className="text-sm font-medium">
          {t.baslik}
        </h3>
        <span className="text-xs text-muted-foreground tabular-nums">{t.kalan(sayi, FOTOGRAF_SINIRI)}</span>
      </div>

      {fotograflar === null && okunuyor ? (
        <p className="flex items-center gap-2 text-xs text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" aria-hidden />
          {tr.ortak.yukleniyor}
        </p>
      ) : sayi === 0 ? (
        <p className="text-xs text-muted-foreground">{t.yok}</p>
      ) : (
        <ul className="grid grid-cols-4 gap-2 sm:grid-cols-5">
          {fotograflar!.map((f, i) => (
            <li key={f.id}>
              <button
                type="button"
                onClick={() => setAcik(i)}
                aria-label={t.buyut(i + 1)}
                className="block aspect-square w-full overflow-hidden rounded-lg border bg-muted outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {f.url ? (
                  // eslint-disable-next-line @next/next/no-img-element -- kısa süreli imzalı bağlantı; next/image önbelleğinden geçmemeli
                  <img src={f.url} alt="" loading="lazy" decoding="async" className="size-full object-cover" />
                ) : (
                  <ImageOff className="m-auto size-5 text-muted-foreground" aria-hidden />
                )}
              </button>
            </li>
          ))}
        </ul>
      )}

      {!kilitli && (
        <FotografEkleDugmesi onSec={onSec} disabled={dolu} className="h-10 justify-self-start" />
      )}
      {!kilitli && dolu && <p className="text-xs text-muted-foreground">{t.sinir(FOTOGRAF_SINIRI)}</p>}
      {!kilitli && <YuklemeListesi yukleme={yukleme} />}

      {fotograflar && acik !== null && (
        <FotografGosterici
          fotograflar={fotograflar}
          sira={Math.min(acik, fotograflar.length - 1)}
          kilitli={kilitli}
          onSira={setAcik}
          onKapat={() => setAcik(null)}
          onSilindi={() => {
            yukleme.yenile();
            if (fotograflar.length <= 1) setAcik(null);
          }}
        />
      )}
    </section>
  );
}

/** Tam ekran gösterim: ileri/geri, sil (onaylı). */
function FotografGosterici({
  fotograflar,
  sira,
  kilitli,
  onSira,
  onKapat,
  onSilindi,
}: {
  fotograflar: Fotograf[];
  sira: number;
  kilitli: boolean;
  onSira: (sira: number) => void;
  onKapat: () => void;
  onSilindi: () => void;
}) {
  const [onay, setOnay] = useState(false);
  const [hata, setHata] = useState<string>();
  const [siliniyor, baslat] = useTransition();
  const f = fotograflar[sira];
  if (!f) return null;
  const toplam = fotograflar.length;

  function git(yeni: number) {
    setOnay(false);
    setHata(undefined);
    onSira((yeni + toplam) % toplam);
  }

  function sil() {
    setHata(undefined);
    baslat(async () => {
      const s = await fotografSil(f.id);
      if (s.hata) {
        setHata(s.hata);
        setOnay(false);
        return;
      }
      setOnay(false);
      onSilindi();
    });
  }

  return (
    <Dialog open onOpenChange={(a) => !a && onKapat()}>
      <DialogContent
        className="flex h-[100dvh] max-h-none w-full max-w-none flex-col gap-3 rounded-none bg-black p-3 text-white ring-0 sm:h-[90dvh] sm:max-w-3xl sm:rounded-xl"
        onKeyDown={(e) => {
          if (e.key === "ArrowLeft") git(sira - 1);
          if (e.key === "ArrowRight") git(sira + 1);
        }}
        showCloseButton={false}
      >
        <div className="flex items-center justify-between gap-2">
          <DialogTitle className="text-sm text-white tabular-nums">
            {t.sayac(sira + 1, toplam)}
          </DialogTitle>
          <Button type="button" variant="ghost" size="icon" className="text-white hover:bg-white/15" onClick={onKapat}>
            <X />
            <span className="sr-only">{tr.ortak.kapat}</span>
          </Button>
        </div>

        <div className="relative flex min-h-0 flex-1 items-center justify-center">
          {f.url ? (
            // eslint-disable-next-line @next/next/no-img-element -- kısa süreli imzalı bağlantı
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

        {!kilitli && (
          <div className="grid gap-2">
            <HataMesaji>{hata}</HataMesaji>
            {onay ? (
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-sm">{t.silSoru}</span>
                <Button type="button" variant="destructive" className="h-10" disabled={siliniyor} onClick={sil}>
                  {siliniyor ? <LoaderCircle className="animate-spin" aria-hidden /> : <Trash2 aria-hidden />}
                  {siliniyor ? t.siliniyor : t.silOnay}
                </Button>
                <Button type="button" variant="secondary" className="h-10" disabled={siliniyor} onClick={() => setOnay(false)}>
                  {tr.ortak.vazgec}
                </Button>
              </div>
            ) : (
              <Button type="button" variant="secondary" className="h-10 justify-self-start" onClick={() => setOnay(true)}>
                <Trash2 aria-hidden />
                {t.sil}
              </Button>
            )}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
