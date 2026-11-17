"use server";

import { redirect } from "next/navigation";
import { KVKK_SURUMU, kvkkOku } from "@/lib/auth/dogrulama";
import { rolGerekli } from "@/lib/auth/oturum";
import { tr } from "@/lib/i18n/tr";
import { createClient } from "@/lib/supabase/server";

export type OnayDurumu = { hata?: string };

export async function onayVer(_onceki: OnayDurumu, formData: FormData): Promise<OnayDurumu> {
  await rolGerekli("student");

  const kvkk = kvkkOku(formData);
  if ("hata" in kvkk) return { hata: kvkk.hata };

  const supabase = await createClient();
  const { error } = await supabase.from("consents").insert({
    version: KVKK_SURUMU,
    explicit_consent: true,
    is_minor: kvkk.onay.isMinor,
    parent_consent: kvkk.onay.parentConsent,
  });
  if (error) return { hata: tr.ortak.beklenmeyenHata };

  redirect("/bugun");
}
