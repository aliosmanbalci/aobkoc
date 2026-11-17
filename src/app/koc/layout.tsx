import { Suspense } from "react";
import { CevrimdisiAlan, CevrimdisiBandi } from "@/components/pwa/baglanti";
import { OnPlanYenileme } from "@/components/pwa/on-plan-yenileme";
import { UstBar } from "@/components/ust-bar";
import { Yukleniyor } from "@/components/yukleniyor";
import { rolGerekli } from "@/lib/auth/oturum";
import { adAl } from "@/lib/auth/profil";
import { kocSayaclari } from "@/lib/koc/veri";
import { KocMenu } from "./koc-menu";

/** Koç bölümü: yalnızca koç rolü girebilir. */
export default function KocLayout({ children }: LayoutProps<"/koc">) {
  return (
    <Suspense fallback={<Yukleniyor />}>
      <KocKapisi>{children}</KocKapisi>
    </Suspense>
  );
}

async function KocKapisi({ children }: { children: React.ReactNode }) {
  await rolGerekli("coach");
  const [ad, sayac] = await Promise.all([adAl(), kocSayaclari()]);
  return (
    <>
      <UstBar ad={ad} genis />
      <KocMenu inceleme={sayac.inceleme} yorum={sayac.yorum} />
      <OnPlanYenileme />
      {/* Haftalık plan geniş ekranda 7 sütun kullanır; diğer sayfalar kendi genişliklerini sınırlar. */}
      <main className="mx-auto flex w-full max-w-screen-2xl flex-1 flex-col gap-6 px-4 py-6">
        <CevrimdisiBandi />
        <CevrimdisiAlan>{children}</CevrimdisiAlan>
      </main>
    </>
  );
}
