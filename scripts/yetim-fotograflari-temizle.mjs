// Depoda (submission-photos) olup veritabanında kaydı olmayan "yetim" fotoğraf dosyalarını bulur ve siler.
// Yetim dosya şöyle oluşur: yükleme bitti ama kayıt açılamadan bağlantı koptu, ya da kaydı silinen fotoğrafın
// dosyası silinemedi, ya da "Öğrenciyi sil" hesabı sildikten sonra son süpürmede bazı dosyaları silemedi.
// Yalnızca 1 günden eski dosyalara bakar (o an yüklenmekte olan fotoğrafa dokunmamak için).
//
// Kullanım (proje klasöründe):
//   node --env-file=.env.local scripts/yetim-fotograflari-temizle.mjs          → yalnızca listeler (bulut)
//   node --env-file=.env.local scripts/yetim-fotograflari-temizle.mjs --sil    → listeler ve siler (bulut)
//   node scripts/yetim-fotograflari-temizle.mjs --yerel [--sil]                → yerel Supabase
//
// .env.local içinde NEXT_PUBLIC_SUPABASE_URL ve SUPABASE_SECRET_KEY bulunmalıdır (--yerel'de gerekmez).
// Yayında aynı iş her gün otomatik yapılır (Vercel Cron → /api/cron/yetim-fotograflar, src/lib/teslim/yetim-temizlik.ts).
// Bu betik elle bakmak/silmek içindir.

import { argv, exit } from "node:process";
import { createClient } from "@supabase/supabase-js";

const KOVA = "submission-photos";
const sil = argv.includes("--sil");

let url = process.env.NEXT_PUBLIC_SUPABASE_URL;
let key = process.env.SUPABASE_SECRET_KEY;
if (argv.includes("--yerel")) {
  const { yerelSupabase } = await import("./yerel-ortam.mjs");
  ({ url, gizli: key } = yerelSupabase());
}

if (!url || !key) {
  console.error("Hata: .env.local içinde NEXT_PUBLIC_SUPABASE_URL ve SUPABASE_SECRET_KEY olmalı.");
  console.error("Komutu proje klasöründe şöyle çalıştırın: node --env-file=.env.local scripts/yetim-fotograflari-temizle.mjs");
  exit(1);
}

const supabase = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

const { data: yollar, error } = await supabase.rpc("orphan_photo_objects", { p_older_than: "1 day" });
if (error) {
  console.error("Yetim dosyalar listelenemedi:", error.code, error.message);
  exit(1);
}

console.log(`Supabase: ${url}`);
if (!yollar.length) {
  console.log("Yetim fotoğraf dosyası yok.");
  exit(0);
}

console.log(`${yollar.length} yetim dosya bulundu:`);
for (const y of yollar) console.log(`  ${y}`);

if (!sil) {
  console.log("\nSilmek için komutu --sil ile yeniden çalıştırın.");
  exit(0);
}

let silinen = 0;
for (let i = 0; i < yollar.length; i += 100) {
  const parti = yollar.slice(i, i + 100);
  const { data, error: silmeHatasi } = await supabase.storage.from(KOVA).remove(parti);
  if (silmeHatasi) {
    console.error("Silme hatası:", silmeHatasi.message);
    exit(1);
  }
  silinen += data.length;
}
console.log(`\n${silinen} dosya silindi.`);
