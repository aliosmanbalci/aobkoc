import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { HesapKarti } from "@/components/hesap/hesap-karti";
import { Yukleniyor } from "@/components/yukleniyor";
import { onayVarMi } from "@/lib/auth/profil";
import { tr } from "@/lib/i18n/tr";
import { OnayFormu } from "./onay-formu";

export const metadata: Metadata = { title: tr.onay.baslik };

export default function OnaySayfasi() {
  return (
    <HesapKarti baslik={tr.onay.baslik} aciklama={tr.onay.aciklama}>
      <Suspense fallback={<Yukleniyor />}>
        <OnayIcerigi />
      </Suspense>
    </HesapKarti>
  );
}

async function OnayIcerigi() {
  if (await onayVarMi()) redirect("/bugun");
  return <OnayFormu />;
}
