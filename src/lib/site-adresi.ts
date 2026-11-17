import "server-only";
import { headers } from "next/headers";

/**
 * Uygulamanın dışarıdan görünen adresi (ör. http://localhost:3000).
 * Davet ve şifre bağlantıları bu adresle üretilir. SITE_URL tanımlıysa o kullanılır,
 * yoksa isteğin geldiği adres (Server Action isteklerinde Origin başlığı) kullanılır.
 */
export async function siteAdresi(): Promise<string> {
  const tanimli = process.env.SITE_URL;
  if (tanimli) return tanimli.replace(/\/+$/, "");

  const h = await headers();
  const origin = h.get("origin");
  if (origin) return origin;

  const host = h.get("x-forwarded-host") ?? h.get("host") ?? "localhost:3000";
  const proto = h.get("x-forwarded-proto") ?? (host.startsWith("localhost") ? "http" : "https");
  return `${proto}://${host}`;
}
