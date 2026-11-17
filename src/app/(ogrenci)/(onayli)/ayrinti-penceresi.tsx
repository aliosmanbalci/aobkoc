"use client";

import { Lock, MessageSquare } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { cn } from "cn";
import { HataMesaji } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { tr } from "@/lib/i18n/tr";
import { NEDEN_SINIRI, type GorevDurumu, type OgrenciGorevi } from "@/lib/plan/durum";
import { dersEtiketi } from "@/lib/plan/gorev";
import type { Fotograf } from "@/lib/teslim/fotograf";
import {
  formDegerleri,
  formNeti,
  formuOku,
  NOT_SINIRI,
  sayiYaz,
  soruAlanlariAcik,
  SORU_ALANLARI,
  type AyrintiFormu,
} from "@/lib/teslim/kurallar";
import { DurumDugmeleri } from "./durum-dugmeleri";
import { fotograflariGetir, teslimKaydet } from "./eylemler";
import type { FotografYukleme } from "./fotograf-yukleme";
import { FotografBolumu } from "./fotograflar";

const t = tr.ogrenci.teslim;
const ETIKET = { solved: t.cozulen, correct: t.dogru, wrong: t.yanlis, blank: t.bos } as const;

/**
 * Görev ayrıntıları (telefonda alttan açılır): durum, soru sayıları ve canlı net, süre, not, fotoğraflar.
 * Kaydet durumu ve ayrıntıları tek çağrıda yazar. Fotoğraflar seçilince hemen yüklenir (Kaydet beklemez).
 * Üst bileşen her açılışta `key` ile yeniden kurar; form kayıtlı değerlerle başlar.
 */
export function AyrintiPenceresi({
  gorev,
  kilitli,
  yukleme,
  onFotografSec,
  onYorumlar,
  onKapat,
}: {
  gorev: OgrenciGorevi;
  kilitli: boolean;
  yukleme: FotografYukleme;
  onFotografSec: () => void;
  /** Bu pencereyi kapatıp yorum penceresini açar (pencereler iç içe açılmaz). */
  onYorumlar: () => void;
  onKapat: () => void;
}) {
  const [durum, setDurum] = useState<GorevDurumu>(gorev.status);
  const [neden, setNeden] = useState(gorev.neden ?? "");
  const [form, setForm] = useState<AyrintiFormu>(() => formDegerleri(gorev.teslim));
  const [soruAcik, setSoruAcik] = useState(() => soruAlanlariAcik(gorev, gorev.teslim));
  const [hata, setHata] = useState<string>();
  const [kaydediliyor, baslat] = useTransition();
  const fotograflar = useFotograflar(gorev.id, yukleme.surum);

  const fotografSayisi = fotograflar.liste?.length ?? gorev.teslim?.fotografSayisi ?? 0;
  const yapilamadi = durum === "yapilamadi";
  const net = formNeti(form);
  const alan = (a: keyof AyrintiFormu) => (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
    setForm((f) => ({ ...f, [a]: e.target.value }));

  function sec(d: GorevDurumu) {
    setHata(undefined);
    setDurum(d === durum ? "bekliyor" : d);
  }

  function kaydet(e: React.FormEvent) {
    e.preventDefault();
    setHata(undefined);
    const okunan = formuOku(form, soruAcik && !yapilamadi);
    if ("hata" in okunan) return setHata(okunan.hata);
    if (yapilamadi && !neden.trim()) return setHata(tr.ogrenci.hatalar.neden);

    baslat(async () => {
      const s = await teslimKaydet(gorev.id, durum, yapilamadi ? neden : undefined, okunan.deger);
      if (s.hata) setHata(s.hata);
      else onKapat();
    });
  }

  return (
    <Dialog open onOpenChange={(a) => !a && !kaydediliyor && onKapat()}>
      <DialogContent
        className={cn(
          "max-h-[92dvh] overflow-y-auto max-sm:top-auto max-sm:bottom-0 max-sm:max-w-full max-sm:translate-y-0 max-sm:rounded-b-none sm:max-w-lg",
          // iPhone alt çubuğu: kaydet çubuğu varsa boşluk onun içinde, yoksa pencerenin altında.
          kilitli && "max-sm:pb-[calc(1rem+env(safe-area-inset-bottom))]",
        )}
      >
        <DialogHeader>
          <DialogTitle>{t.baslik}</DialogTitle>
          <DialogDescription>
            {dersEtiketi(gorev)} – {gorev.description}
          </DialogDescription>
        </DialogHeader>

        <form className="grid gap-5" onSubmit={kaydet} noValidate>
          {kilitli && (
            <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
              <Lock className="mt-px size-3.5 shrink-0" aria-hidden />
              {t.kilitli}
            </p>
          )}

          <fieldset disabled={kilitli || kaydediliyor} className="grid gap-5">
            <div className="grid gap-2">
              <h3 className="text-sm font-medium">{t.durum}</h3>
              <DurumDugmeleri
                secili={durum}
                tamamlandiPasif={gorev.photo_required && fotografSayisi === 0}
                onSec={sec}
              />
              {durum === "bekliyor" && <p className="text-xs text-muted-foreground">{t.bekliyor}</p>}
              {gorev.photo_required && fotografSayisi === 0 && durum !== "tamamlandi" && (
                <p className="text-xs text-muted-foreground">{tr.ogrenci.fotograf.once}</p>
              )}
            </div>

            {yapilamadi ? (
              <div className="grid gap-2">
                <Label htmlFor={`neden-${gorev.id}`}>{tr.ogrenci.neden.baslik}</Label>
                <div className="flex flex-wrap gap-2">
                  {tr.ogrenci.neden.hazir.map((h) => (
                    <button
                      key={h}
                      type="button"
                      aria-pressed={neden.trim() === h}
                      onClick={() => setNeden(h)}
                      className="min-h-10 rounded-full border px-3 text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                    >
                      {h}
                    </button>
                  ))}
                </div>
                <Textarea
                  id={`neden-${gorev.id}`}
                  value={neden}
                  onChange={(e) => setNeden(e.target.value)}
                  maxLength={NEDEN_SINIRI}
                  placeholder={tr.ogrenci.neden.yerTutucu}
                />
                <p className="text-xs text-muted-foreground">{t.yapilamadiBilgi}</p>
              </div>
            ) : (
              <>
                {soruAcik ? (
                  <div className="grid gap-2">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="text-sm font-medium">{t.sorular}</h3>
                      {net != null && (
                        <p className="text-sm font-semibold tabular-nums" aria-live="polite">
                          {t.net}: {sayiYaz(net)}
                        </p>
                      )}
                    </div>
                    <div className="grid grid-cols-4 gap-2">
                      {SORU_ALANLARI.map((a) => (
                        <div key={a} className="grid gap-1">
                          <Label htmlFor={`${a}-${gorev.id}`} className="text-xs">
                            {ETIKET[a]}
                          </Label>
                          <Input
                            id={`${a}-${gorev.id}`}
                            inputMode="numeric"
                            pattern="[0-9]*"
                            autoComplete="off"
                            value={form[a]}
                            onChange={alan(a)}
                            className="h-10 text-center tabular-nums"
                          />
                        </div>
                      ))}
                    </div>
                    <p className="text-xs text-muted-foreground">{t.cozulenOtomatik}</p>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setSoruAcik(true)}
                    className="justify-self-start rounded text-sm font-medium text-primary underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {t.soruEkle}
                  </button>
                )}

                <div className="grid gap-2">
                  <Label htmlFor={`sure-${gorev.id}`}>{t.sure}</Label>
                  <div className="flex flex-wrap items-center gap-2">
                    <Input
                      id={`sure-${gorev.id}`}
                      inputMode="numeric"
                      pattern="[0-9]*"
                      autoComplete="off"
                      value={form.minutes}
                      onChange={alan("minutes")}
                      className="h-10 w-20 text-center tabular-nums"
                    />
                    {t.sureHizli.map((n) => (
                      <button
                        key={n}
                        type="button"
                        aria-pressed={form.minutes.trim() === String(n)}
                        onClick={() => setForm((f) => ({ ...f, minutes: String(n) }))}
                        className="min-h-10 rounded-full border px-3 text-sm tabular-nums outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                      >
                        {t.sureDugme(n)}
                      </button>
                    ))}
                  </div>
                </div>
              </>
            )}

            <div className="grid gap-1.5">
              <Label htmlFor={`not-${gorev.id}`}>{t.not}</Label>
              <Textarea
                id={`not-${gorev.id}`}
                value={form.note}
                onChange={alan("note")}
                maxLength={NOT_SINIRI}
                placeholder={t.notYerTutucu}
              />
            </div>
          </fieldset>

          <FotografBolumu
            fotograflar={fotograflar.liste}
            okunuyor={fotograflar.okunuyor}
            kilitli={kilitli}
            yukleme={yukleme}
            onSec={onFotografSec}
          />
          <HataMesaji>{fotograflar.hata}</HataMesaji>

          <button
            type="button"
            onClick={onYorumlar}
            disabled={kaydediliyor}
            className="flex min-h-10 items-center gap-2 justify-self-start rounded-lg text-sm outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
          >
            <MessageSquare className="size-4 text-muted-foreground" aria-hidden />
            <span className="font-medium text-primary">{tr.yorum.dugme(gorev.yorumSayisi)}</span>
            {gorev.okunmamisYorum > 0 && (
              <span className="rounded-full bg-violet-600 px-2 py-0.5 text-xs font-medium text-white tabular-nums dark:bg-violet-500">
                {tr.yorum.yeni(gorev.okunmamisYorum)}
              </span>
            )}
          </button>

          <HataMesaji>{hata}</HataMesaji>

          {!kilitli && (
            <DialogFooter className="sticky -bottom-4 z-10 max-sm:pb-[calc(1rem+env(safe-area-inset-bottom))]">
              <Button type="button" variant="outline" className="h-10" disabled={kaydediliyor} onClick={onKapat}>
                {tr.ortak.vazgec}
              </Button>
              <Button type="submit" className="h-10" disabled={kaydediliyor}>
                {kaydediliyor ? tr.ortak.kaydediliyor : t.kaydet}
              </Button>
            </DialogFooter>
          )}
        </form>
      </DialogContent>
    </Dialog>
  );
}

/** Görevin fotoğrafları (imzalı bağlantılar). Pencere açılınca ve her yükleme/silmede yeniden okunur. */
function useFotograflar(gorevId: string, surum: number) {
  const [durum, setDurum] = useState<{ liste: Fotograf[] | null; hata?: string; okunan?: number }>({ liste: null });

  useEffect(() => {
    let iptal = false;
    fotograflariGetir(gorevId).then(
      (s) => {
        if (iptal) return;
        setDurum((d) => (s.fotograflar ? { liste: s.fotograflar, okunan: surum } : { ...d, hata: s.hata, okunan: surum }));
      },
      () => {
        if (!iptal) setDurum((d) => ({ ...d, hata: tr.ogrenci.fotograf.hatalar.baglanti, okunan: surum }));
      },
    );
    return () => {
      iptal = true;
    };
  }, [gorevId, surum]);

  return { liste: durum.liste, hata: durum.hata, okunuyor: durum.okunan !== surum };
}
