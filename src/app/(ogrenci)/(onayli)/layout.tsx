import { redirect } from "next/navigation";
import { Suspense } from "react";
import { Yukleniyor } from "@/components/yukleniyor";
import { onayVarMi } from "@/lib/auth/profil";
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
  return (
    <>
      {/* Alt menünün altında içerik kalmasın. */}
      <div className="pb-20">{children}</div>
      <AltMenu />
    </>
  );
}
