import type { Metadata } from "next";
import Link from "next/link";
import { Suspense } from "react";
import { HataMesaji } from "@/components/form";
import { HesapKarti } from "@/components/hesap/hesap-karti";
import { SifreFormu } from "@/components/hesap/sifre-formu";
import { Yukleniyor } from "@/components/yukleniyor";
import { oturumAl } from "@/lib/auth/oturum";
import { tr } from "@/lib/i18n/tr";

export const metadata: Metadata = { title: tr.sifreYenile.baslik };

export default function SifreYenileSayfasi({ searchParams }: PageProps<"/sifre-yenile">) {
  return (
    <HesapKarti baslik={tr.sifreYenile.baslik} aciklama={tr.sifreYenile.aciklama}>
      <Suspense fallback={<Yukleniyor />}>
        <SifreYenileIcerigi searchParams={searchParams} />
      </Suspense>
    </HesapKarti>
  );
}

async function SifreYenileIcerigi({
  searchParams,
}: Pick<PageProps<"/sifre-yenile">, "searchParams">) {
  const { t } = await searchParams;
  const kod = typeof t === "string" && t ? t : null;

  // Kod yoksa: giriş yapmış kullanıcı kendi şifresini değiştirebilir.
  if (!kod && !(await oturumAl())) {
    return (
      <div className="grid gap-4">
        <HataMesaji>{tr.sifreYenile.baglantiYok}</HataMesaji>
        <Link
          href="/sifremi-unuttum"
          className="text-center text-sm text-primary underline-offset-4 hover:underline"
        >
          {tr.sifreYenile.yeniBaglantiIste}
        </Link>
      </div>
    );
  }

  return <SifreFormu tur="yenile" kod={kod} />;
}
