import { redirect } from "next/navigation";
import { Suspense } from "react";
import { KopyaKaydi } from "@/components/pwa/kopya-kaydi";
import { Yukleniyor } from "@/components/yukleniyor";
import { onayVarMi } from "@/lib/auth/profil";
import { createClient } from "@/lib/supabase/server";
import { AltMenu } from "./alt-menu";

/** KVKK onayı kayıtlı olmayan öğrenci önce /onay sayfasına gider. */
export default function OnayliLayout({ children }: LayoutProps<"/">) {
  return (
    <Suspense fallback={<Yukleniyor />}>
      <OnayKapisi>{children}</OnayKapisi>
    </Suspense>
  );
}

async function OnayKapisi({ children }: { children: React.ReactNode }) {
  if (!(await onayVarMi())) redirect("/onay");
  // Koç panelindeki "son giriş": en fazla 5 dakikada bir yazılır (veritabanı denetler). Hata ekranı engellemez.
  const supabase = await createClient();
  const { error } = await supabase.rpc("touch_last_seen");
  if (error) console.error("[öğrenci] son görülme yazılamadı", error.code, error.message);
  return (
    <>
      {/* Alt menünün altında içerik kalmasın. */}
      <div className="pb-[calc(5rem+env(safe-area-inset-bottom))]">{children}</div>
      <AltMenu />
      <KopyaKaydi />
    </>
  );
}
