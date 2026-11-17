// Yerel Supabase'in adresi ve anahtarları (`npx supabase status`). .env.local'a dokunmaz.
// Yerel Supabase çalışmıyorsa açıklayıcı bir mesajla çıkar.
import { execFileSync } from "node:child_process";
import { networkInterfaces } from "node:os";

export function yerelSupabase() {
  let cikti;
  try {
    cikti = execFileSync("npx", ["supabase", "status", "-o", "env"], { encoding: "utf8", stdio: ["ignore", "pipe", "ignore"] });
  } catch {
    console.error("Yerel Supabase çalışmıyor. Önce proje klasöründe `npx supabase start` çalıştırın.");
    process.exit(1);
  }

  const deger = (ad) => cikti.match(new RegExp(`^${ad}="?([^"\\n]+)"?$`, "m"))?.[1];
  const url = deger("API_URL");
  const yayin = deger("PUBLISHABLE_KEY");
  const gizli = deger("SECRET_KEY");
  if (!url || !yayin || !gizli) {
    console.error("Yerel Supabase bilgileri okunamadı (`npx supabase status`).");
    process.exit(1);
  }
  return { url, yayin, gizli };
}

/** Bilgisayarın yerel ağdaki IPv4 adresi (telefonun bağlanacağı adres). */
export function agAdresi() {
  const adresler = Object.values(networkInterfaces())
    .flat()
    .filter((a) => a && a.family === "IPv4" && !a.internal)
    .map((a) => a.address);
  return adresler.find((a) => /^(192\.168|10|172\.(1[6-9]|2\d|3[01]))\./.test(a)) ?? adresler[0];
}
