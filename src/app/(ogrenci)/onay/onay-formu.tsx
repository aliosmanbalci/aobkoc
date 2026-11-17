"use client";

import { HataMesaji } from "@/components/form";
import { useFormEylemi } from "@/components/form-eylemi";
import { KvkkAlanlari } from "@/components/hesap/kvkk-alanlari";
import { Button } from "@/components/ui/button";
import { tr } from "@/lib/i18n/tr";
import { onayVer } from "./actions";

export function OnayFormu() {
  const [durum, onSubmit, bekliyor] = useFormEylemi(onayVer, {});

  return (
    <form onSubmit={onSubmit} className="grid gap-4">
      <KvkkAlanlari />
      <HataMesaji>{durum.hata}</HataMesaji>
      <Button type="submit" size="lg" className="h-10" disabled={bekliyor}>
        {bekliyor ? tr.onay.gonderiliyor : tr.onay.gonder}
      </Button>
    </form>
  );
}
