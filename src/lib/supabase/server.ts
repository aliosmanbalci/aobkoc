import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "./database.types";
import { requireSupabaseEnv } from "./env";

/**
 * Sunucu tarafında (Server Component, Server Action, Route Handler) kullanılan Supabase istemcisi.
 * Her istekte yeniden oluşturulmalıdır; global değişkende saklanmaz.
 */
export async function createClient() {
  const { url, key } = requireSupabaseEnv();
  const cookieStore = await cookies();

  return createServerClient<Database>(url, key, {
    cookies: {
      getAll() {
        return cookieStore.getAll();
      },
      setAll(cookiesToSet) {
        try {
          cookiesToSet.forEach(({ name, value, options }) =>
            cookieStore.set(name, value, options),
          );
        } catch {
          // Server Component içinden çerez yazılamaz; oturum yenilemesini proxy yapar.
        }
      },
    },
  });
}
