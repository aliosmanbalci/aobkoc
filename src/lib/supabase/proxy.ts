import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  ACIK_YOLLAR,
  ROL_BOLUMLERI,
  anaSayfa,
  rolOku,
  yolEslesir,
} from "@/lib/auth/roller";
import { getSupabaseEnv } from "./env";

/**
 * Her istekte Supabase oturumunu yeniler ve hızlı (iyimser) yönlendirme yapar:
 * - giriş yapmamış kullanıcı korumalı sayfalardan /giris'e,
 * - giriş yapmış kullanıcı "/" ve "/giris"ten kendi ana sayfasına,
 * - başka rolün bölümüne girmeye çalışan kullanıcı kendi ana sayfasına.
 * Asıl yetki kontrolü sayfa düzenlerinde (rolGerekli) ve veritabanında (RLS) yapılır.
 */
export async function updateSession(request: NextRequest) {
  let response = NextResponse.next({ request });

  const env = getSupabaseEnv();
  if (!env) return response;

  const supabase = createServerClient(env.url, env.key, {
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        cookiesToSet.forEach(({ name, value }) =>
          request.cookies.set(name, value),
        );
        response = NextResponse.next({ request });
        cookiesToSet.forEach(({ name, value, options }) =>
          response.cookies.set(name, value, options),
        );
        Object.entries(headers).forEach(([k, v]) => response.headers.set(k, v));
      },
    },
  });

  // createServerClient ile getClaims arasına kod eklemeyin: oturum yenilemesi burada tetiklenir.
  const { data } = await supabase.auth.getClaims();
  const claims = data?.claims;

  const yol = request.nextUrl.pathname;

  const yonlendir = (hedef: string) => {
    const url = request.nextUrl.clone();
    url.pathname = hedef;
    url.search = "";
    const yanit = NextResponse.redirect(url);
    // Yenilenen oturum çerezleri yönlendirmede kaybolmasın.
    response.cookies.getAll().forEach((cerez) => yanit.cookies.set(cerez));
    yanit.headers.set("Cache-Control", "private, no-store");
    return yanit;
  };

  if (!claims?.sub) {
    const acik = ACIK_YOLLAR.some((onek) => yolEslesir(yol, onek));
    return acik ? response : yonlendir("/giris");
  }

  const rol = rolOku(claims.app_metadata);
  const ev = anaSayfa(rol);

  if (ev && (yol === "/" || yolEslesir(yol, "/giris"))) return yonlendir(ev);

  const bolum = ROL_BOLUMLERI.find((b) => yolEslesir(yol, b.onek));
  if (bolum && bolum.rol !== rol) return yonlendir(ev ?? "/giris");

  return response;
}
