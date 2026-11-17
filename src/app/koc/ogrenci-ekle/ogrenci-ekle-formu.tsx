"use client";

import { useState } from "react";
import { Alan, HataMesaji, Secim } from "@/components/form";
import { useFormEylemi } from "@/components/form-eylemi";
import { Button } from "@/components/ui/button";
import { tr } from "@/lib/i18n/tr";
import { alanZorunluMu } from "@/lib/koc/alan";
import { ogrenciEkle, type BaglantiDurumu } from "../actions";
import { BaglantiPaneli } from "../baglanti-paneli";

const secenekler = (kayit: Record<string | number, string>) =>
  Object.entries(kayit).map(([deger, etiket]) => ({ deger, etiket }));

export function OgrenciEkleFormu() {
  // Her yeni öğrenci için form sıfırdan çizilsin diye anahtar değiştirilir.
  const [anahtar, setAnahtar] = useState(0);
  return <Form key={anahtar} yeniden={() => setAnahtar((a) => a + 1)} />;
}

function Form({ yeniden }: { yeniden: () => void }) {
  const [durum, onSubmit, bekliyor] = useFormEylemi<BaglantiDurumu>(ogrenciEkle, {});
  const f = tr.koc.form;
  // Alanın zorunluluğu sınıfa bağlıdır (9–10'da isteğe bağlı). Hata sonrası form sıfırlanmadığı için
  // seçim burada tutulur; zorunluluk ve ipucu her zaman ekrandaki sınıfa uyar.
  const [sinif, setSinif] = useState("");
  const alanZorunlu = alanZorunluMu(sinif);

  if (durum.baglanti) {
    return (
      <div className="grid gap-4">
        <BaglantiPaneli bilgi={durum.baglanti} />
        <Button type="button" variant="ghost" onClick={yeniden} className="justify-self-start">
          {f.baskaOgrenci}
        </Button>
      </div>
    );
  }

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <Alan id="adSoyad" etiket={f.adSoyad} autoComplete="off" required />
      <Alan
        id="eposta"
        type="email"
        etiket={f.eposta}
        ipucu={f.epostaIpucu}
        autoComplete="off"
        inputMode="email"
        required
      />
      <Alan
        id="telefon"
        type="tel"
        etiket={f.telefon}
        ipucu={f.telefonIpucu}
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
          defaultValue=""
          required={alanZorunlu}
        />
      </div>
      <Alan id="hedef" etiket={f.hedef} ipucu={f.hedefIpucu} autoComplete="off" />
      <Secim
        id="haftaBasi"
        etiket={f.haftaBasi}
        ipucu={f.haftaBasiIpucu}
        secenekler={secenekler(tr.secenekler.gun)}
        defaultValue="1"
        required
      />
      <HataMesaji>{durum.hata}</HataMesaji>
      <Button type="submit" size="lg" className="h-10" disabled={bekliyor}>
        {bekliyor ? f.kaydediliyor : f.kaydet}
      </Button>
    </form>
  );
}
