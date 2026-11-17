import type { Database } from "@/lib/supabase/database.types";

export type Rol = Database["public"]["Enums"]["user_role"];

const ROLLER: readonly Rol[] = ["coach", "student", "parent"];

/**
 * Rolü JWT'deki app_metadata'dan okur.
 * app_metadata'yı yalnızca sunucu (secret key) yazabilir; user_metadata'ya asla güvenilmez.
 */
export function rolOku(appMetadata: unknown): Rol | null {
  if (!appMetadata || typeof appMetadata !== "object") return null;
  const rol = (appMetadata as Record<string, unknown>).role;
  return ROLLER.includes(rol as Rol) ? (rol as Rol) : null;
}

/** Rolün giriş sonrası açılan sayfası. Ekranı olmayan roller için null. */
export function anaSayfa(rol: Rol | null): string | null {
  if (rol === "coach") return "/koc";
  if (rol === "student") return "/bugun";
  return null;
}

/** Giriş yapmadan açılabilen sayfalar. */
export const ACIK_YOLLAR = ["/giris", "/sifremi-unuttum", "/davet", "/sifre-yenile"];

/** Yalnızca belirli bir rolün açabildiği bölümler. */
export const ROL_BOLUMLERI: { onek: string; rol: Rol }[] = [
  { onek: "/koc", rol: "coach" },
  { onek: "/bugun", rol: "student" },
  { onek: "/gun", rol: "student" },
  { onek: "/hafta", rol: "student" },
  { onek: "/onay", rol: "student" },
];

export function yolEslesir(yol: string, onek: string) {
  return yol === onek || yol.startsWith(`${onek}/`);
}
