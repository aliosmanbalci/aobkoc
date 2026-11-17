import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { oturumAl } from "./oturum";

/** Giriş yapan kullanıcının adı (üst bar için). */
export const adAl = cache(async (): Promise<string> => {
  const oturum = await oturumAl();
  if (!oturum) return "";
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("full_name").eq("id", oturum.id).maybeSingle();
  return data?.full_name ?? "";
});

/** Giriş yapan kullanıcının KVKK onayı kayıtlı mı? */
export const onayVarMi = cache(async (): Promise<boolean> => {
  const oturum = await oturumAl();
  if (!oturum) return false;
  const supabase = await createClient();
  const { data } = await supabase.from("consents").select("id").eq("user_id", oturum.id).limit(1);
  return Boolean(data?.length);
});
