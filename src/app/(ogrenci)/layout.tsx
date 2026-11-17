import { Suspense } from "react";
import { CevrimdisiAlan, CevrimdisiBandi } from "@/components/pwa/baglanti";
import { OnPlanYenileme } from "@/components/pwa/on-plan-yenileme";
import { UstBar } from "@/components/ust-bar";
import { Yukleniyor } from "@/components/yukleniyor";
import { rolGerekli } from "@/lib/auth/oturum";
import { adAl } from "@/lib/auth/profil";

/** Öğrenci bölümü: yalnızca öğrenci rolü girebilir. */
export default function OgrenciLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<Yukleniyor />}>
      <OgrenciKapisi>{children}</OgrenciKapisi>
    </Suspense>
  );
}

async function OgrenciKapisi({ children }: { children: React.ReactNode }) {
  await rolGerekli("student");
  return (
    <>
      <UstBar ad={await adAl()} />
      <OnPlanYenileme />
      <main className="mx-auto flex w-full max-w-xl flex-1 flex-col gap-6 px-4 py-6">
        <CevrimdisiBandi />
        <CevrimdisiAlan>{children}</CevrimdisiAlan>
      </main>
    </>
  );
}
