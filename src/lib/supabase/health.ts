import { getSupabaseEnv } from "./env";

export type SupabaseDurum = "bagli" | "yapilandirilmadi" | "hata";

/** Supabase Auth sağlık uç noktasını yoklayarak adres ve anahtarın geçerli olduğunu kontrol eder. */
export async function checkSupabase(): Promise<SupabaseDurum> {
  const env = getSupabaseEnv();
  if (!env) return "yapilandirilmadi";
  try {
    const res = await fetch(`${env.url}/auth/v1/health`, {
      headers: { apikey: env.key },
      cache: "no-store",
      signal: AbortSignal.timeout(5000),
    });
    return res.ok ? "bagli" : "hata";
  } catch {
    return "hata";
  }
}
