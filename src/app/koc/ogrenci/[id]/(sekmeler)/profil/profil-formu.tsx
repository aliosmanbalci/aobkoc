"use client";

import { Archive, ArchiveRestore, CircleCheck, Lock } from "lucide-react";
import { useState, useTransition } from "react";
import { Alan, HataMesaji, Secim } from "@/components/form";
import { useFormEylemi } from "@/components/form-eylemi";
import { Button } from "@/components/ui/button";
import { tr } from "@/lib/i18n/tr";
import { alanZorunluMu } from "@/lib/koc/alan";
import type { OgrenciProfili } from "@/lib/koc/veri";
import { telefonGoster } from "@/lib/telefon";
import { arsivDurumu, profilKaydet, type ProfilDurumu } from "./actions";

const secenekler = (kayit: Record<string | number, string>) =>
  Object.entries(kayit).map(([deger, etiket]) => ({ deger, etiket }));

const f = tr.koc.form;
const p = tr.ogrenciDetay.profil;

/**
 * Öğrenci bilgileri. Hafta başlangıç günü, öğrencinin bu hafta veya sonrası için kayıtlı haftası varsa kilitlidir
 * (mevcut haftalar bozulmasın; veritabanı da YK011 ile reddeder).
 */
export function ProfilFormu({ ogrenci, haftaBasiKilitli }: { ogrenci: OgrenciProfili; haftaBasiKilitli: boolean }) {
  const [durum, onSubmit, bekliyor] = useFormEylemi<ProfilDurumu>(profilKaydet.bind(null, ogrenci.id), {});
  // Alan 9–10'da isteğe bağlıdır: seçili alan boşa çekilebilir. Seçim burada tutulur ki hata sonrası da
  // zorunluluk ve ipucu ekrandaki sınıfa uysun.
  const [sinif, setSinif] = useState(ogrenci.grade ?? "");
  const alanZorunlu = alanZorunluMu(sinif);

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <Alan id="adSoyad" etiket={f.adSoyad} defaultValue={ogrenci.full_name} autoComplete="off" required />
      <Alan
        id="telefon"
        type="tel"
        etiket={f.telefon}
        defaultValue={ogrenci.phone ? telefonGoster(ogrenci.phone) : ""}
        autoComplete="off"
        inputMode="tel"
        required
      />
      <div className="grid gap-4 sm:grid-cols-2">
        <Secim
          id="sinif"
          etiket={f.sinif}
          secenekler={secenekler(tr.secenekler.sinif)}
          bosSecenek={tr.ortak.secin}
          value={sinif}
          onChange={(e) => setSinif(e.target.value)}
          required
        />
        <Secim
          id="alan"
          etiket={f.alan}
          ipucu={alanZorunlu ? undefined : f.alanIpucu}
          secenekler={secenekler(tr.secenekler.alan)}
          bosSecenek={tr.ortak.secin}
          defaultValue={ogrenci.field ?? ""}
          required={alanZorunlu}
        />
      </div>
      <Alan id="hedef" etiket={f.hedef} ipucu={f.hedefIpucu} defaultValue={ogrenci.target ?? ""} autoComplete="off" />
      <div className="grid gap-4 sm:grid-cols-2">
        <Secim
          id="haftaBasi"
          etiket={f.haftaBasi}
          ipucu={haftaBasiKilitli ? undefined : p.haftaBasiIpucu}
          secenekler={secenekler(tr.secenekler.gun)}
          defaultValue={String(ogrenci.week_start_day)}
          disabled={haftaBasiKilitli}
        />
        <Alan
          id="sinavTarihi"
          type="date"
          etiket={p.sinavTarihi}
          ipucu={p.sinavTarihiIpucu}
          defaultValue={ogrenci.exam_date ?? ""}
        />
      </div>
      {haftaBasiKilitli && (
        <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
          <Lock className="mt-px size-3.5 shrink-0" aria-hidden />
          {p.haftaBasiKilitli}
        </p>
      )}
      <HataMesaji>{durum.hata}</HataMesaji>
      <div className="flex flex-wrap items-center gap-3">
        <Button type="submit" className="h-10" disabled={bekliyor}>
          {bekliyor ? tr.ortak.kaydediliyor : p.kaydet}
        </Button>
        {durum.kaydedildi && !bekliyor && (
          <span role="status" className="inline-flex items-center gap-1 text-sm text-green-700 dark:text-green-400">
            <CircleCheck className="size-4" aria-hidden />
            {tr.ortak.kaydedildi}
          </span>
        )}
      </div>
    </form>
  );
}

/** Arşivle (onaylı) / Arşivden çıkar. */
export function ArsivDugmesi({ ogrenciId, arsivde }: { ogrenciId: string; arsivde: boolean }) {
  const [onay, setOnay] = useState(false);
  const [hata, setHata] = useState<string>();
  const [bekliyor, baslat] = useTransition();

  function degistir(arsiv: boolean) {
    setHata(undefined);
    baslat(async () => {
      const s = await arsivDurumu(ogrenciId, arsiv);
      if (s.hata) setHata(s.hata);
      setOnay(false);
    });
  }

  return (
    <div className="grid gap-2">
      {arsivde ? (
        <>
          <p className="text-sm font-medium">{p.arsiv.arsivde}</p>
          <Button type="button" variant="outline" className="h-10 justify-self-start" disabled={bekliyor} onClick={() => degistir(false)}>
            <ArchiveRestore aria-hidden />
            {p.arsiv.cikar}
          </Button>
        </>
      ) : onay ? (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm">{p.arsiv.soru}</span>
          <Button type="button" variant="destructive" className="h-10" disabled={bekliyor} onClick={() => degistir(true)}>
            {p.arsiv.onay}
          </Button>
          <Button type="button" variant="secondary" className="h-10" disabled={bekliyor} onClick={() => setOnay(false)}>
            {tr.ortak.vazgec}
          </Button>
        </div>
      ) : (
        <Button type="button" variant="outline" className="h-10 justify-self-start" onClick={() => setOnay(true)}>
          <Archive aria-hidden />
          {p.arsiv.arsivle}
        </Button>
      )}
      <HataMesaji>{hata}</HataMesaji>
    </div>
  );
}
