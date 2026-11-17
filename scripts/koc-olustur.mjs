// Koç hesabı oluşturur (tek seferlik).
//
// Kullanım (proje klasöründe):
//   node --env-file=.env.local scripts/koc-olustur.mjs
//   node --env-file=.env.local scripts/koc-olustur.mjs --site https://ornek.vercel.app
//
// .env.local içinde NEXT_PUBLIC_SUPABASE_URL ve SUPABASE_SECRET_KEY bulunmalıdır.
// Script e-posta ve ad sorar, hesabı app_metadata'da role=coach ile açar ve
// şifre belirlemek için tek kullanımlık (24 saat geçerli) bir bağlantı yazar. Şifre terminale yazılmaz.
// Bu e-postayla bir hesap zaten varsa hiçbir şey değiştirmeden durur.

import { createInterface } from "node:readline/promises";
import { stdin, stdout, argv, exit } from "node:process";
import { createClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.SUPABASE_SECRET_KEY;
const siteIndex = argv.indexOf("--site");
const site = (siteIndex > -1 ? argv[siteIndex + 1] : "http://localhost:3000").replace(/\/+$/, "");

if (!url || !key) {
  console.error("Hata: .env.local içinde NEXT_PUBLIC_SUPABASE_URL ve SUPABASE_SECRET_KEY olmalı.");
  console.error("Komutu proje klasöründe şöyle çalıştırın: node --env-file=.env.local scripts/koc-olustur.mjs");
  exit(1);
}

const rl = createInterface({ input: stdin, output: stdout });
const satirlar = rl[Symbol.asyncIterator]();

/** Soruyu yazar ve bir satır okur (girdi tek seferde yapıştırılsa da satırlar kaybolmaz). */
async function sor(soru) {
  stdout.write(soru);
  const { value, done } = await satirlar.next();
  if (done) {
    console.error("\nGiriş kesildi, hiçbir şey değişmedi.");
    exit(1);
  }
  return value.trim();
}

console.log(`\nSupabase projesi: ${url}`);
const eposta = (await sor("Koçun e-posta adresi: ")).toLowerCase();
const ad = await sor("Koçun adı soyadı: ");

if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(eposta) || !ad) {
  console.error("Hata: geçerli bir e-posta ve ad girin.");
  rl.close();
  exit(1);
}

const onay = (await sor(`\n${eposta} (${ad}) için KOÇ hesabı açılsın mı? (e/h): `)).toLowerCase();
rl.close();
if (onay !== "e" && onay !== "evet") {
  console.log("Vazgeçildi, hiçbir şey değişmedi.");
  exit(0);
}

const supabase = createClient(url, key, {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

const { data, error } = await supabase.auth.admin.createUser({
  email: eposta,
  email_confirm: true,
  app_metadata: { role: "coach" },
  user_metadata: { full_name: ad },
});

if (error) {
  if (error.code === "email_exists") {
    console.error("\nHata: bu e-postayla bir hesap zaten var. Hiçbir şey değiştirilmedi.");
    console.error("Bu hesabı koç yapmak istiyorsanız önce Supabase panelinden (Authentication → Users) silin.");
  } else {
    console.error(`\nHata: hesap açılamadı (${error.code ?? error.message}).`);
  }
  exit(1);
}

const { data: profil } = await supabase
  .from("profiles")
  .select("role")
  .eq("id", data.user.id)
  .single();
if (profil?.role !== "coach") {
  console.error("\nHata: hesap açıldı ama profil koç olarak görünmüyor. Migration'lar bu projeye gönderilmiş mi?");
  exit(1);
}

const { data: link, error: linkError } = await supabase.auth.admin.generateLink({
  type: "recovery",
  email: eposta,
});
if (linkError) {
  console.error(`\nHesap açıldı ama bağlantı üretilemedi (${linkError.code ?? linkError.message}).`);
  console.error("Giriş ekranındaki \"Şifremi unuttum\" ile şifre belirleyebilirsiniz.");
  exit(1);
}

console.log("\nKoç hesabı hazır.");
console.log("Şifrenizi belirlemek için bu bağlantıyı tarayıcıda açın (24 saat geçerli, tek kullanımlık):\n");
console.log(`  ${site}/sifre-yenile?t=${encodeURIComponent(link.properties.hashed_token)}\n`);
