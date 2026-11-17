// Geliştirme sunucusunu YEREL Supabase'e bağlı açar (npm run dev:yerel).
// .env.local buluttaki projeyi gösterebilir; bu komut onu değiştirmeden, yalnızca bu çalıştırma için
// yerel adresi ve yerel anahtarları kullanır. Önce `npx supabase start` çalışmış olmalıdır.
//
// Telefondan denemek için: npm run dev:yerel -- --telefon
//   Supabase adresi 127.0.0.1 yerine bilgisayarın ağ adresi olur (telefon 127.0.0.1'e ulaşamaz) ve
//   Next bu adresten gelen istekleri kabul eder (next.config.ts → allowedDevOrigins, TELEFON_ADRESI).
//   Telefon ve bilgisayar aynı Wi-Fi'de olmalıdır.
import { spawn } from "node:child_process";
import { agAdresi, yerelSupabase } from "./yerel-ortam.mjs";

const { url, yayin, gizli } = yerelSupabase();
const telefon = process.argv.includes("--telefon");
const ortam = { NEXT_PUBLIC_SUPABASE_URL: url, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: yayin, SUPABASE_SECRET_KEY: gizli };

if (telefon) {
  const ip = agAdresi();
  if (!ip) {
    console.error("Bilgisayarın ağ adresi bulunamadı. Wi-Fi'ye bağlı olduğunuzdan emin olun.");
    process.exit(1);
  }
  ortam.NEXT_PUBLIC_SUPABASE_URL = url.replace(/127\.0\.0\.1|localhost/, ip);
  ortam.TELEFON_ADRESI = ip;
  console.log(`\nTelefonda açın:  http://${ip}:3000\n(Telefon ve bilgisayar aynı Wi-Fi'de olmalı.)\n`);
}

console.log(`Yerel Supabase: ${ortam.NEXT_PUBLIC_SUPABASE_URL}`);
const sunucu = spawn("npx", ["next", "dev"], {
  stdio: "inherit",
  // Ortamdaki değerler .env.local'dakilerden önce gelir.
  env: { ...process.env, ...ortam },
});
sunucu.on("exit", (kod) => process.exit(kod ?? 0));
