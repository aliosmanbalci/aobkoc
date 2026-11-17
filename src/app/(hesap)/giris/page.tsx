import type { Metadata } from "next";
import { HesapKarti } from "@/components/hesap/hesap-karti";
import { tr } from "@/lib/i18n/tr";
import { GirisFormu } from "./giris-formu";

export const metadata: Metadata = { title: tr.giris.baslik };

export default function GirisSayfasi() {
  return (
    <HesapKarti baslik={tr.giris.baslik} aciklama={tr.giris.aciklama}>
      <GirisFormu />
    </HesapKarti>
  );
}
