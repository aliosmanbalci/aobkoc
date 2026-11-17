"use client";

import { CircleCheck } from "lucide-react";
import { useRef, useState, type FormEvent } from "react";
import { HataMesaji, OnayKutusu, secimSinifi } from "@/components/form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { tr } from "@/lib/i18n/tr";
import {
  dersAdi,
  dersDegeri,
  dersDegeriCoz,
  dersEtiketi,
  GOREV_TURLERI,
  SINAVLAR,
  SINIR,
  type Gorev,
  type GorevTuru,
} from "@/lib/plan/gorev";
import { gunAdi, gunAy } from "@/lib/tarih/bicim";
import type { Tarih } from "@/lib/tarih/hafta";

const SON_SECIM = "yks.plan.sonSecim";

type SonSecim = { ders?: string; tur?: GorevTuru };

function sonSecimOku(): SonSecim {
  try {
    const s = JSON.parse(localStorage.getItem(SON_SECIM) ?? "{}") as SonSecim;
    return {
      ders: typeof s.ders === "string" && dersDegeriCoz(s.ders) ? s.ders : undefined,
      tur: s.tur && GOREV_TURLERI.includes(s.tur) ? s.tur : undefined,
    };
  } catch {
    return {};
  }
}

function sonSecimYaz(s: SonSecim) {
  try {
    localStorage.setItem(SON_SECIM, JSON.stringify(s));
  } catch {
    // Gizli pencere vb.: hatırlamasa da çalışır.
  }
}

type Degerler = {
  tarih: Tarih;
  ders: string;
  konu: string;
  aciklama: string;
  tur: GorevTuru;
  hedefSoru: string;
  hedefDakika: string;
  kaynak: string;
  fotograf: boolean;
};

function ilkDegerler(tarih: Tarih, gorev?: Gorev): Degerler {
  if (gorev) {
    return {
      tarih: gorev.date,
      ders: dersDegeri(gorev.exam, gorev.subject),
      konu: gorev.topic ?? "",
      aciklama: gorev.description,
      tur: gorev.type,
      hedefSoru: gorev.target_questions?.toString() ?? "",
      hedefDakika: gorev.target_minutes?.toString() ?? "",
      kaynak: gorev.resource ?? "",
      fotograf: gorev.photo_required,
    };
  }
  const son = sonSecimOku();
  return {
    tarih,
    ders: son.ders ?? "",
    konu: "",
    aciklama: "",
    tur: son.tur ?? "diger",
    hedefSoru: "",
    hedefDakika: "",
    kaynak: "",
    fotograf: false,
  };
}

/**
 * Görev ekleme/düzenleme penceresi. Yeni görevde Enter "kaydet ve yenisine geç"tir:
 * pencere açık kalır; gün, ders, tür ve kaynak korunur, imleç konuya döner.
 * `onKaydet` doğrulama hatası varsa mesajı döndürür; yoksa görevi ekrana hemen ekleyip kaydeder.
 */
export function GorevFormu({
  acik,
  onKapat,
  gunler,
  tarih,
  gorev,
  onKaydet,
}: {
  acik: boolean;
  onKapat: () => void;
  gunler: Tarih[];
  tarih: Tarih;
  gorev?: Gorev;
  onKaydet: (formData: FormData, gorev?: Gorev) => string | undefined;
}) {
  return (
    <Dialog open={acik} onOpenChange={(a) => !a && onKapat()}>
      {acik && (
        <FormIcerigi
          key={gorev?.id ?? tarih}
          onKapat={onKapat}
          gunler={gunler}
          tarih={tarih}
          gorev={gorev}
          onKaydet={onKaydet}
        />
      )}
    </Dialog>
  );
}

function FormIcerigi({
  onKapat,
  gunler,
  tarih,
  gorev,
  onKaydet,
}: Omit<Parameters<typeof GorevFormu>[0], "acik">) {
  const [d, setD] = useState<Degerler>(() => ilkDegerler(tarih, gorev));
  const [hata, setHata] = useState<string>();
  const [eklenen, setEklenen] = useState<string>();
  const dersRef = useRef<HTMLSelectElement>(null);
  const konuRef = useRef<HTMLInputElement>(null);

  const degistir = <K extends keyof Degerler>(alan: K) => (deger: Degerler[K]) =>
    setD((o) => ({ ...o, [alan]: deger }));

  const secili = dersDegeriCoz(d.ders);
  const listede = secili && secili.exam && secili.subject in tr.dersler[secili.exam];

  function onSubmit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const formData = new FormData(e.currentTarget);
    const sorun = onKaydet(formData, gorev);
    if (sorun) {
      setHata(sorun);
      return;
    }
    setHata(undefined);
    sonSecimYaz({ ders: d.ders, tur: d.tur });

    const kapat = (e.nativeEvent as SubmitEvent).submitter?.dataset.kapat === "evet";
    if (gorev || kapat) {
      onKapat();
      return;
    }
    const ozet = [secili ? dersEtiketi(secili) : "", d.konu || d.aciklama].filter(Boolean).join(" – ");
    setEklenen(tr.plan.form.eklendi(ozet));
    setD((o) => ({ ...o, konu: "", aciklama: "", hedefSoru: "", hedefDakika: "" }));
    konuRef.current?.focus();
  }

  return (
    <DialogContent className="sm:max-w-lg" initialFocus={d.ders ? konuRef : dersRef}>
      <DialogHeader>
        <DialogTitle>{gorev ? tr.plan.form.duzenleBaslik : tr.plan.form.yeniBaslik}</DialogTitle>
        <DialogDescription>{tr.plan.form.aciklamaMetni}</DialogDescription>
      </DialogHeader>
      <form onSubmit={onSubmit} className="grid gap-3" noValidate>
        <div className="grid gap-3 sm:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
          <div className="grid gap-1.5">
            <Label htmlFor="gf-tarih">{tr.plan.form.gun}</Label>
            <select
              id="gf-tarih"
              name="tarih"
              className={secimSinifi}
              value={d.tarih}
              onChange={(e) => degistir("tarih")(e.target.value)}
            >
              {gunler.map((g) => (
                <option key={g} value={g}>
                  {`${gunAdi(g)}, ${gunAy(g)}`}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="gf-ders">
              {tr.plan.form.ders} <span className="text-muted-foreground">({tr.ortak.zorunluAlan})</span>
            </Label>
            <select
              ref={dersRef}
              id="gf-ders"
              name="ders"
              required
              className={secimSinifi}
              value={d.ders}
              onChange={(e) => degistir("ders")(e.target.value)}
            >
              <option value="">{tr.plan.form.dersSecin}</option>
              {SINAVLAR.map((s) => (
                <optgroup key={s} label={tr.secenekler.sinav[s]}>
                  {Object.entries(tr.dersler[s]).map(([kod, ad]) => (
                    <option key={kod} value={dersDegeri(s, kod)}>
                      {`${tr.secenekler.sinav[s]} · ${ad}`}
                    </option>
                  ))}
                </optgroup>
              ))}
              {secili && !listede && (
                <optgroup label={tr.plan.form.listedeYok}>
                  <option value={d.ders}>{dersEtiketi(secili) || dersAdi(secili.subject)}</option>
                </optgroup>
              )}
            </select>
          </div>
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="gf-konu">{tr.plan.form.konu}</Label>
          <Input
            ref={konuRef}
            id="gf-konu"
            name="konu"
            className="h-10"
            maxLength={SINIR.konu}
            placeholder={tr.plan.form.konuYerTutucu}
            value={d.konu}
            onChange={(e) => degistir("konu")(e.target.value)}
          />
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="gf-aciklama">
            {tr.plan.form.aciklama} <span className="text-muted-foreground">({tr.ortak.zorunluAlan})</span>
          </Label>
          <Input
            id="gf-aciklama"
            name="aciklama"
            required
            className="h-10"
            maxLength={SINIR.aciklama}
            placeholder={tr.plan.form.aciklamaYerTutucu}
            value={d.aciklama}
            onChange={(e) => degistir("aciklama")(e.target.value)}
          />
        </div>

        <div className="grid grid-cols-2 gap-3 sm:grid-cols-[minmax(0,3fr)_minmax(0,2fr)_minmax(0,2fr)]">
          <div className="col-span-2 grid gap-1.5 sm:col-span-1">
            <Label htmlFor="gf-tur">{tr.plan.form.tur}</Label>
            <select
              id="gf-tur"
              name="tur"
              className={secimSinifi}
              value={d.tur}
              onChange={(e) => degistir("tur")(e.target.value as GorevTuru)}
            >
              {GOREV_TURLERI.map((t) => (
                <option key={t} value={t}>
                  {tr.secenekler.gorevTuru[t]}
                </option>
              ))}
            </select>
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="gf-soru">{tr.plan.form.hedefSoru}</Label>
            <Input
              id="gf-soru"
              name="hedefSoru"
              type="number"
              inputMode="numeric"
              min={0}
              step={1}
              className="h-10"
              value={d.hedefSoru}
              onChange={(e) => degistir("hedefSoru")(e.target.value)}
            />
          </div>
          <div className="grid gap-1.5">
            <Label htmlFor="gf-dakika">{tr.plan.form.hedefDakika}</Label>
            <Input
              id="gf-dakika"
              name="hedefDakika"
              type="number"
              inputMode="numeric"
              min={0}
              step={5}
              className="h-10"
              value={d.hedefDakika}
              onChange={(e) => degistir("hedefDakika")(e.target.value)}
            />
          </div>
        </div>

        <div className="grid gap-1.5">
          <Label htmlFor="gf-kaynak">{tr.plan.form.kaynak}</Label>
          <Input
            id="gf-kaynak"
            name="kaynak"
            className="h-10"
            maxLength={SINIR.kaynak}
            placeholder={tr.plan.form.kaynakYerTutucu}
            value={d.kaynak}
            onChange={(e) => degistir("kaynak")(e.target.value)}
          />
        </div>

        <OnayKutusu id="gf-fotograf" name="fotograf" checked={d.fotograf} onChange={(e) => degistir("fotograf")(e.target.checked)}>
          {tr.plan.form.fotografZorunlu}
        </OnayKutusu>

        <HataMesaji>{hata}</HataMesaji>
        {eklenen && !hata && (
          <p role="status" className="flex items-center gap-2 text-sm text-green-700 dark:text-green-400">
            <CircleCheck className="size-4 shrink-0" aria-hidden />
            <span className="truncate">{eklenen}</span>
          </p>
        )}

        <DialogFooter className="items-center">
          <p className="mr-auto hidden text-xs text-muted-foreground sm:block">
            {gorev ? null : tr.plan.form.klavyeIpucu}
          </p>
          {/* İlk gönder düğmesi Enter'ın varsayılanıdır. */}
          <Button type="submit" className="h-10 sm:order-last">
            {gorev ? tr.plan.form.kaydet : tr.plan.form.kaydetVeYeni}
          </Button>
          {!gorev && (
            <Button type="submit" variant="outline" className="h-10" data-kapat="evet">
              {tr.plan.form.kaydet}
            </Button>
          )}
        </DialogFooter>
      </form>
    </DialogContent>
  );
}
