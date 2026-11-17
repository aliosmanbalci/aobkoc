import type { Metadata } from "next";
import { HesapKarti } from "@/components/hesap/hesap-karti";
import { tr } from "@/lib/i18n/tr";
import { SifremiUnuttumFormu } from "./sifremi-unuttum-formu";

export const metadata: Metadata = { title: tr.sifremiUnuttum.baslik };

export default function SifremiUnuttumSayfasi() {
  return (
    <HesapKarti baslik={tr.sifremiUnuttum.baslik} aciklama={tr.sifremiUnuttum.aciklama}>
      <SifremiUnuttumFormu />
    </HesapKarti>
  );
}
