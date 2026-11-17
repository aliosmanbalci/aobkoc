import { Alan } from "@/components/form";
import { EN_KISA_SIFRE } from "@/lib/auth/dogrulama";
import { tr } from "@/lib/i18n/tr";

export function SifreAlanlari() {
  return (
    <>
      <Alan
        id="sifre"
        type="password"
        etiket={tr.sifre.yeni}
        ipucu={tr.sifre.kural}
        autoComplete="new-password"
        minLength={EN_KISA_SIFRE}
        required
      />
      <Alan
        id="sifreTekrar"
        type="password"
        etiket={tr.sifre.tekrar}
        autoComplete="new-password"
        minLength={EN_KISA_SIFRE}
        required
      />
    </>
  );
}
