import "server-only";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "./database.types";
import { requireSupabaseEnv } from "./env";

/**
 * Secret key ile çalışan yönetici istemcisi: RLS'yi atlar, kullanıcı açar ve bağlantı üretir.
 * Yalnızca sunucuda, yetki kontrolünden SONRA kullanılır. Anahtar asla tarayıcıya gitmez.
 */
export function createAdminClient() {
  const { url } = requireSupabaseEnv();
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!key) {
    throw new Error("SUPABASE_SECRET_KEY tanımlı değil (.env.local).");
  }
  return createClient<Database>(url, key, {
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });
}
