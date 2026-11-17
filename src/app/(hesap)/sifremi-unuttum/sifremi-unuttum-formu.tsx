"use client";

import Link from "next/link";
import { Alan, BasariMesaji, HataMesaji } from "@/components/form";
import { useFormEylemi } from "@/components/form-eylemi";
import { Button } from "@/components/ui/button";
import { sifreBaglantisiGonder } from "@/lib/auth/eylemler";
import { tr } from "@/lib/i18n/tr";

export function SifremiUnuttumFormu() {
  const [durum, onSubmit, bekliyor] = useFormEylemi(sifreBaglantisiGonder, {});

  return (
    <div className="grid gap-4">
      {durum.gonderildi ? (
        <BasariMesaji>{tr.sifremiUnuttum.gonderildi}</BasariMesaji>
      ) : (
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
          <HataMesaji>{durum.hata}</HataMesaji>
          <Button type="submit" size="lg" className="h-10" disabled={bekliyor}>
            {bekliyor ? tr.sifremiUnuttum.gonderiliyor : tr.sifremiUnuttum.gonder}
          </Button>
        </form>
      )}
      <p className="text-sm text-muted-foreground">{tr.sifremiUnuttum.kocaSor}</p>
      <Link
        href="/giris"
        className="text-center text-sm text-primary underline-offset-4 hover:underline"
      >
        {tr.sifremiUnuttum.giriseDon}
      </Link>
    </div>
  );
}
