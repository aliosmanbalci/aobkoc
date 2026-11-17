import type { Metadata } from "next";
import { Suspense } from "react";
import { HataMesaji } from "@/components/form";
import { HesapKarti } from "@/components/hesap/hesap-karti";
import { SifreFormu } from "@/components/hesap/sifre-formu";
import { Yukleniyor } from "@/components/yukleniyor";
import { baglantiEpostasi } from "@/lib/auth/baglanti-epostasi";
import { tr } from "@/lib/i18n/tr";

// Başlık sabittir: hesabın e-postası başlığa ve meta etiketlerine (WhatsApp önizlemesi) asla konmaz.
export const metadata: Metadata = { title: tr.davet.baslik };

export default function DavetSayfasi({ searchParams }: PageProps<"/davet">) {
  return (
    <HesapKarti baslik={tr.davet.baslik} aciklama={tr.davet.aciklama}>
      <Suspense fallback={<Yukleniyor />}>
        <DavetIcerigi searchParams={searchParams} />
      </Suspense>
    </HesapKarti>
  );
}

async function DavetIcerigi({ searchParams }: Pick<PageProps<"/davet">, "searchParams">) {
  const { t } = await searchParams;
  const kod = typeof t === "string" && t ? t : null;
  if (!kod) return <HataMesaji>{tr.davet.baglantiYok}</HataMesaji>;
  return <SifreFormu tur="davet" kod={kod} eposta={await baglantiEpostasi(kod)} />;
}
