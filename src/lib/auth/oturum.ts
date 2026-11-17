import "server-only";
import { redirect } from "next/navigation";
import { connection } from "next/server";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { anaSayfa, rolOku, type Rol } from "./roller";

export type Oturum = { id: string; rol: Rol | null; eposta: string | null };

/**
 * Giriş yapan kullanıcı (JWT doğrulanarak). Aynı istekte bir kez çalışır.
 * Çerez okuduğu için yalnızca <Suspense> içindeki bileşenlerden veya Server Action'lardan çağrılır.
 */
export const oturumAl = cache(async (): Promise<Oturum | null> => {
  // Oturum kontrolü saat kullanır (JWT süresi); önceden çizim (prerender) burada durmalı.
  await connection();
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (!claims?.sub) return null;
  return {
    id: claims.sub,
    rol: rolOku(claims.app_metadata),
    eposta: typeof claims.email === "string" && claims.email ? claims.email : null,
  };
});

/** Kullanıcı verilen rolde değilse kendi ana sayfasına (veya girişe) yönlendirir. */
export async function rolGerekli(rol: Rol): Promise<Oturum> {
  const oturum = await oturumAl();
  if (!oturum) redirect("/giris");
  if (oturum.rol !== rol) redirect(anaSayfa(oturum.rol) ?? "/giris");
  return oturum;
}
