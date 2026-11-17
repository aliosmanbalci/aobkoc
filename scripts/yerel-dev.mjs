// Geliştirme sunucusunu YEREL Supabase'e bağlı açar (npm run dev:yerel).
// .env.local buluttaki projeyi gösterebilir; bu komut onu değiştirmeden, yalnızca bu çalıştırma için
// yerel adresi ve yerel anahtarları kullanır. Önce `npx supabase start` çalışmış olmalıdır.
//
// Telefondan denemek için: npm run dev:yerel -- --telefon
//   Supabase adresi 127.0.0.1 yerine bilgisayarın ağ adresi olur (telefon 127.0.0.1'e ulaşamaz) ve
//   Next bu adresten gelen istekleri kabul eder (next.config.ts → allowedDevOrigins, TELEFON_ADRESI).
//   Telefon ve bilgisayar aynı Wi-Fi'de olmalıdır.
//
// Yayın sürümüyle denemek için: npm run dev:yerel -- --uretim
//   Uygulamayı Vercel'deki gibi derler (next build) ve açar (next start). Service worker (çevrimdışı görüntüleme)
//   yalnızca bu kipte ve güvenli bağlantıda (http://localhost) çalışır. Kod değişiklikleri kendiliğinden yansımaz;
//   değişiklikten sonra komutu yeniden çalıştırın. Açık bir `npm run dev` varsa önce onu kapatın.
import { spawn, spawnSync } from "node:child_process";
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
const uretim = process.argv.includes("--uretim");
// Ortamdaki değerler .env.local'dakilerden önce gelir.
const env = { ...process.env, ...ortam };

if (uretim) {
  console.log("Yayın sürümü derleniyor (1–2 dakika sürebilir)…");
  const derleme = spawnSync("npx", ["next", "build"], { stdio: "inherit", env });
  if (derleme.status !== 0) process.exit(derleme.status ?? 1);
  console.log(`\nBilgisayarda açın:  http://localhost:3000\n`);
}

const sunucu = spawn("npx", ["next", uretim ? "start" : "dev"], {
  stdio: "inherit",
  env,
});
sunucu.on("exit", (kod) => process.exit(kod ?? 0));
