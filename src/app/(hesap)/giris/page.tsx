import type { Metadata } from "next";
import { HesapKarti } from "@/components/hesap/hesap-karti";
import { tr } from "@/lib/i18n/tr";
import { AnaEkranNotu } from "./ana-ekran-notu";
import { GirisFormu } from "./giris-formu";

export const metadata: Metadata = { title: tr.giris.baslik };

export default function GirisSayfasi() {
  return (
    <HesapKarti baslik={tr.giris.baslik} aciklama={tr.giris.aciklama}>
      <div className="grid gap-4">
        <AnaEkranNotu />
        <GirisFormu />
      </div>
    </HesapKarti>
  );
}
