import { Suspense } from "react";
import { UstBar } from "@/components/ust-bar";
import { Yukleniyor } from "@/components/yukleniyor";
import { rolGerekli } from "@/lib/auth/oturum";
import { adAl } from "@/lib/auth/profil";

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
  return (
    <>
      <UstBar ad={await adAl()} />
      <main className="mx-auto flex w-full max-w-5xl flex-1 flex-col gap-6 px-4 py-6">
        {children}
      </main>
    </>
  );
}
