// Geliştirme sunucusunu YEREL Supabase'e bağlı açar (npm run dev:yerel).
// .env.local buluttaki projeyi gösterebilir; bu komut onu değiştirmeden, yalnızca bu çalıştırma için
// yerel adresi ve yerel anahtarları kullanır. Önce `npx supabase start` çalışmış olmalıdır.
import { execFileSync, spawn } from "node:child_process";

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

console.log(`Yerel Supabase: ${url}`);
const sunucu = spawn("npx", ["next", "dev"], {
  stdio: "inherit",
  // Ortamdaki değerler .env.local'dakilerden önce gelir.
  env: { ...process.env, NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: yayin, SUPABASE_SECRET_KEY: gizli },
});
sunucu.on("exit", (kod) => process.exit(kod ?? 0));
