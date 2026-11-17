"use client";

import { CircleAlert, LoaderCircle, RotateCcw, ThumbsUp, Undo2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { cn } from "cn";
import { HataMesaji } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { tr } from "@/lib/i18n/tr";
import type { Enums } from "@/lib/supabase/database.types";
import { gunAy, gunKisa } from "@/lib/tarih/bicim";
import type { Tarih } from "@/lib/tarih/hafta";
import { YORUM_SINIRI } from "@/lib/yorum/yorum";
import { incele } from "../actions";

const t = tr.inceleme;

export type KopyaGunu = { tarih: Tarih; hafta: Enums<"week_status"> | null };

/**
 * İnceleme ekranının altındaki sabit çubuk: Onayla / Tekrar et (veya sonuç ve "Geri al").
 * Kuyruktan gelindiyse işlemden sonra "Sonraki teslim"e geçer.
 */
export function IncelemePaneli({
  gorevId,
  durum,
  sonuc,
  gorulen,
  sonrakiAdres,
  kopyaGunleri,
  tekrarVar,
  planAdresi,
  bugun,
}: {
  gorevId: string;
  durum: Enums<"task_status">;
  sonuc: Enums<"review_status"> | null;
  gorulen: string | null;
  /** Kuyruktan gelindiyse işlemden sonra açılacak adres; değilse null (sayfada kalınır). */
  sonrakiAdres: string | null;
  kopyaGunleri: KopyaGunu[];
  tekrarVar: boolean;
  /** Öğrencinin plan editörü (seçilen günün haftası eklenir) */
  planAdresi: string;
  bugun: Tarih;
}) {
  const router = useRouter();
  const [hata, setHata] = useState<string>();
  const [tekrarAcik, setTekrarAcik] = useState(false);
  const [bekliyor, baslat] = useTransition();

  function gonder(yeni: Enums<"review_status"> | null, kopya: Tarih | null = null, yorum = "") {
    setHata(undefined);
    baslat(async () => {
      const s = await incele(gorevId, yeni, gorulen, kopya, yorum);
      if (s.hata) {
        setHata(s.hata);
        return;
      }
      setTekrarAcik(false);
      if (yeni && sonrakiAdres) router.push(sonrakiAdres);
    });
  }

  if (durum === "bekliyor") {
    return (
      <div className="rounded-xl border border-dashed p-3 text-sm text-muted-foreground">{t.isaretlenmedi}</div>
    );
  }

  return (
    <div className="sticky bottom-0 z-20 -mx-4 grid gap-2 border-t bg-background/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur supports-backdrop-filter:bg-background/80 sm:mx-0 sm:rounded-xl sm:border">
      {!tekrarAcik && <HataMesaji>{hata}</HataMesaji>}
      {sonuc ? (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="flex items-center gap-2 text-sm font-medium">
            {sonuc === "onaylandi" ? (
              <ThumbsUp className="size-4 text-green-700 dark:text-green-400" aria-hidden />
            ) : (
              <RotateCcw className="size-4 text-amber-700 dark:text-amber-400" aria-hidden />
            )}
            {t.sonuc}: {tr.secenekler.incelemeDurumu[sonuc]}
          </p>
          <Button type="button" variant="outline" className="h-10" disabled={bekliyor} onClick={() => gonder(null)}>
            {bekliyor ? <LoaderCircle className="animate-spin" aria-hidden /> : <Undo2 aria-hidden />}
            {t.geriAl}
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          <Button
            type="button"
            className="h-12 bg-green-600 text-base text-white hover:bg-green-700 dark:bg-green-700 dark:hover:bg-green-600"
            disabled={bekliyor}
            onClick={() => gonder("onaylandi")}
          >
            {bekliyor ? <LoaderCircle className="animate-spin" aria-hidden /> : <ThumbsUp aria-hidden />}
            {t.onayla}
          </Button>
          <Button
            type="button"
            variant="outline"
            className="h-12 border-amber-500 text-base text-amber-800 hover:bg-amber-50 dark:text-amber-300 dark:hover:bg-amber-950"
            disabled={bekliyor}
            onClick={() => {
              setHata(undefined);
              setTekrarAcik(true);
            }}
          >
            <RotateCcw aria-hidden />
            {t.tekrarEt}
          </Button>
        </div>
      )}

      {tekrarAcik && (
        <TekrarPenceresi
          kopyaGunleri={kopyaGunleri}
          tekrarVar={tekrarVar}
          planAdresi={planAdresi}
          bugun={bugun}
          bekliyor={bekliyor}
          hata={hata}
          onGonder={(gun, yorum) => gonder("tekrar_et", gun, yorum)}
          onKapat={() => !bekliyor && setTekrarAcik(false)}
        />
      )}
    </div>
  );
}

function TekrarPenceresi({
  kopyaGunleri,
  tekrarVar,
  planAdresi,
  bugun,
  bekliyor,
  hata,
  onGonder,
  onKapat,
}: {
  kopyaGunleri: KopyaGunu[];
  tekrarVar: boolean;
  planAdresi: string;
  bugun: Tarih;
  bekliyor: boolean;
  hata?: string;
  onGonder: (gun: Tarih | null, yorum: string) => void;
  onKapat: () => void;
}) {
  const [gun, setGun] = useState<Tarih | null>(tekrarVar ? null : (kopyaGunleri[1]?.tarih ?? kopyaGunleri[0]?.tarih ?? null));
  const [yorum, setYorum] = useState("");
  const secili = kopyaGunleri.find((k) => k.tarih === gun);
  const secim =
    "min-h-11 rounded-lg border px-2.5 py-1.5 text-left text-sm outline-none focus-visible:ring-3 focus-visible:ring-ring/50 aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground";

  return (
    <Dialog open onOpenChange={(a) => !a && onKapat()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto max-sm:top-auto max-sm:bottom-0 max-sm:max-w-full max-sm:translate-y-0 max-sm:rounded-b-none sm:max-w-lg max-sm:pb-[calc(1rem+env(safe-area-inset-bottom))]">
        <DialogHeader>
          <DialogTitle>{t.tekrar.baslik}</DialogTitle>
          <DialogDescription>{t.tekrar.aciklama}</DialogDescription>
        </DialogHeader>

        <form
          className="grid gap-4"
          onSubmit={(e) => {
            e.preventDefault();
            onGonder(gun, yorum);
          }}
        >
          <fieldset disabled={bekliyor} className="grid gap-2">
            <legend className="mb-2 text-sm font-medium">{t.tekrar.gunEtiketi}</legend>
            {tekrarVar ? (
              <p className="text-sm text-muted-foreground">{t.hatalar.zatenKopya}</p>
            ) : (
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <button type="button" aria-pressed={gun === null} onClick={() => setGun(null)} className={cn(secim, "col-span-full sm:col-span-1")}>
                  {t.tekrar.kopyalama}
                </button>
                {kopyaGunleri.map((k) => (
                  <button key={k.tarih} type="button" aria-pressed={gun === k.tarih} onClick={() => setGun(k.tarih)} className={secim}>
                    <span className="block font-medium">
                      {k.tarih === bugun ? tr.tarih.bugun : gunKisa(k.tarih)} {gunAy(k.tarih)}
                    </span>
                    <span className="block text-xs opacity-80">
                      {k.hafta === "published" ? tr.plan.durum.published : k.hafta === "draft" ? tr.plan.durum.draft : tr.plan.durum.yok}
                    </span>
                  </button>
                ))}
              </div>
            )}
          </fieldset>

          {secili && secili.hafta !== "published" && (
            <p className="flex items-start gap-2 rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200">
              <CircleAlert className="mt-0.5 size-4 shrink-0" aria-hidden />
              <span>
                {secili.hafta === "draft" ? t.tekrar.taslakUyari : t.tekrar.yokUyari}{" "}
                <Link href={`${planAdresi}?hafta=${secili.tarih}`} className="font-medium underline underline-offset-2">
                  {t.planaGit}
                </Link>
              </span>
            </p>
          )}

          <div className="grid gap-1.5">
            <Label htmlFor="tekrar-yorum">{t.yorumEkle}</Label>
            <Textarea
              id="tekrar-yorum"
              value={yorum}
              onChange={(e) => setYorum(e.target.value)}
              maxLength={YORUM_SINIRI}
              placeholder={t.tekrar.yorumYerTutucu}
              disabled={bekliyor}
            />
          </div>

          <HataMesaji>{hata}</HataMesaji>

          <DialogFooter>
            <Button type="button" variant="outline" className="h-10" disabled={bekliyor} onClick={onKapat}>
              {tr.ortak.vazgec}
            </Button>
            <Button type="submit" className="h-10" disabled={bekliyor}>
              {bekliyor ? <LoaderCircle className="animate-spin" aria-hidden /> : <RotateCcw aria-hidden />}
              {bekliyor ? t.kaydediliyor : t.tekrar.gonder}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
