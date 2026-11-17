"use client";

import Link from "next/link";
import { Alan, HataMesaji } from "@/components/form";
import { useFormEylemi } from "@/components/form-eylemi";
import { Button } from "@/components/ui/button";
import { girisYap } from "@/lib/auth/eylemler";
import { tr } from "@/lib/i18n/tr";

export function GirisFormu() {
  const [durum, onSubmit, bekliyor] = useFormEylemi(girisYap, {});

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <Alan
        id="eposta"
        type="email"
        etiket={tr.ortak.eposta}
        autoComplete="email"
        inputMode="email"
        defaultValue={durum.eposta}
        required
      />
      <Alan
        id="sifre"
        type="password"
        etiket={tr.giris.sifre}
        autoComplete="current-password"
        required
      />
      <HataMesaji>{durum.hata}</HataMesaji>
      <Button type="submit" size="lg" className="h-10" disabled={bekliyor}>
        {bekliyor ? tr.giris.gonderiliyor : tr.giris.gonder}
      </Button>
      <Link
        href="/sifremi-unuttum"
        className="text-center text-sm text-primary underline-offset-4 hover:underline"
      >
        {tr.giris.sifremiUnuttum}
      </Link>
    </form>
  );
}
