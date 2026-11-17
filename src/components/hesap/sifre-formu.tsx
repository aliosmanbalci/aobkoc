"use client";

import { Alan, HataMesaji } from "@/components/form";
import { useFormEylemi } from "@/components/form-eylemi";
import { KvkkAlanlari } from "@/components/hesap/kvkk-alanlari";
import { SifreAlanlari } from "@/components/hesap/sifre-alanlari";
import { Button } from "@/components/ui/button";
import {
  davetiTamamla,
  sifreyiYenile,
  type SifreBelirlemeDurumu,
} from "@/lib/auth/eylemler";
import { tr } from "@/lib/i18n/tr";

/**
 * /davet (şifre + KVKK) ve /sifre-yenile (yalnızca şifre) formu.
 * kod: bağlantıdaki tek kullanımlık kod. Kod kullanıldıktan sonra form oturumla gönderilir.
 * eposta: hesabın e-postası (biliniyorsa). Salt okunur "username" alanında durur: tarayıcının şifre yöneticisi
 * (iPhone'da iCloud Anahtar Zinciri) şifreyi bu e-postayla kaydeder. Sunucudaki eylem bu alanı okumaz.
 */
export function SifreFormu({
  tur,
  kod,
  eposta,
}: {
  tur: "davet" | "yenile";
  kod: string | null;
  eposta: string | null;
}) {
  const [durum, onSubmit, bekliyor] = useFormEylemi<SifreBelirlemeDurumu>(
    tur === "davet" ? davetiTamamla : sifreyiYenile,
    {},
  );
  const metinler = tur === "davet" ? tr.davet : tr.sifreYenile;

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      {kod && !durum.kodKullanildi && <input type="hidden" name="t" value={kod} />}
      {eposta && (
        <Alan
          id="hesapEpostasi"
          type="email"
          etiket={tr.ortak.eposta}
          ipucu={tr.sifre.hesapIpucu}
          autoComplete="username"
          value={eposta}
          readOnly
        />
      )}
      <SifreAlanlari />
      {tur === "davet" && <KvkkAlanlari />}
      <HataMesaji>{durum.hata}</HataMesaji>
      <Button type="submit" size="lg" className="h-10" disabled={bekliyor}>
        {bekliyor ? metinler.gonderiliyor : metinler.gonder}
      </Button>
    </form>
  );
}
