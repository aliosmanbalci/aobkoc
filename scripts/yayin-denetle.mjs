// Yayındaki (veya yerelde `next start` ile açılmış) uygulamanın güvenlik denetimi. Yalnızca okur; tek istisna,
// davet sayfasını denemek için verilen deneme hesabına yeni bir şifre bağlantısı üretmesidir (--eposta).
// Bu, o hesabın daha önce üretilmiş bağlantısını geçersiz kılar: gerçek bir öğrencinin e-postasıyla çalıştırmayın.
//
// Denetlenenler:
//   1. Güvenlik başlıkları (giriş sayfası): X-Frame-Options, CSP frame-ancestors, nosniff, Referrer-Policy,
//      Permissions-Policy, HSTS.
//   2. Secret key tarayıcıya gidiyor mu: sayfaların yüklediği tüm JS dosyalarında "sb_secret_xxxxxxxxxx" biçiminde
//      bir anahtar ve (ortamda varsa) anahtarın kendisi aranır (anahtar ekrana yazılmaz). Supabase kütüphanesi
//      anahtar türünü ayırt etmek için yalnızca "sb_secret_" önekini içerir; bu sızıntı sayılmaz.
//      Aynı dosyalarda bildirim (VAPID) gizli anahtarı da aranır: değişkenin adı (VAPID_PRIVATE_KEY) ve (ortamda
//      varsa) değerin kendisi. Değeri de aratmak için --env-file=.env.local ile çalıştırın (--yerel ile birlikte de olur).
//   3. robots.txt her şeyi kapatıyor mu; zamanlanmış temizlik adresi anahtarsız çağrıyı reddediyor mu (401).
//   4. (--eposta ile) Davet ve şifre yenileme sayfası: e-posta formda var; <title>, meta etiketleri ve <head>'de yok
//      (WhatsApp önizlemesi gibi bir istekle de); sayfa saklanmıyor (no-store) ve adres bilgisi göndermiyor
//      (no-referrer); sayfayı açmak kodu harcamıyor.
//
// Kullanım (proje klasöründe):
//   node scripts/yayin-denetle.mjs http://localhost:3000 --yerel --eposta mehmet@yerel.test
//   node --env-file=.env.local scripts/yayin-denetle.mjs https://<adres>.vercel.app [--eposta deneme@...]

import { argv, env, exit } from "node:process";
import { createClient } from "@supabase/supabase-js";

const site = argv[2]?.replace(/\/+$/, "");
if (!site || !/^https?:\/\//.test(site)) {
  console.error("Kullanım: node scripts/yayin-denetle.mjs <site-adresi> [--yerel] [--eposta deneme@...]");
  exit(1);
}
const epostaIndeks = argv.indexOf("--eposta");
const eposta = epostaIndeks > 0 ? argv[epostaIndeks + 1] : null;

let url = env.NEXT_PUBLIC_SUPABASE_URL;
let gizli = env.SUPABASE_SECRET_KEY;
const vapidGizli = env.VAPID_PRIVATE_KEY?.trim() || null;
if (argv.includes("--yerel")) {
  const { yerelSupabase } = await import("./yerel-ortam.mjs");
  ({ url, gizli } = yerelSupabase());
}

let hata = 0;
function sonuc(tamam, mesaj) {
  console.log(`${tamam ? "  ✓" : "  ✗"} ${mesaj}`);
  if (!tamam) hata++;
}

async function getir(yol, basliklar = {}) {
  const yanit = await fetch(site + yol, { redirect: "manual", headers: basliklar });
  return { yanit, govde: await yanit.text() };
}

// ---------------------------------------------------------------------------
console.log(`\n1) Güvenlik başlıkları (${site}/giris)`);
const giris = await getir("/giris");
const b = (ad) => giris.yanit.headers.get(ad) ?? "";
sonuc(giris.yanit.status === 200, `giriş sayfası açılıyor (${giris.yanit.status})`);
sonuc(b("x-frame-options") === "DENY", `X-Frame-Options: ${b("x-frame-options") || "yok"}`);
sonuc(b("content-security-policy").includes("frame-ancestors 'none'"), "CSP: frame-ancestors 'none'");
sonuc(b("x-content-type-options") === "nosniff", `X-Content-Type-Options: ${b("x-content-type-options") || "yok"}`);
sonuc(b("referrer-policy") === "strict-origin-when-cross-origin", `Referrer-Policy: ${b("referrer-policy") || "yok"}`);
sonuc(b("permissions-policy").includes("microphone=()"), "Permissions-Policy: mikrofon kapalı");
sonuc(/max-age=\d+/.test(b("strict-transport-security")), `HSTS: ${b("strict-transport-security") || "yok"}`);

// ---------------------------------------------------------------------------
console.log("\n2) Secret key tarayıcıya gidiyor mu");
const sayfalar = [giris.govde, (await getir("/sifremi-unuttum")).govde, (await getir("/davet?t=yok")).govde];
const betikler = new Set();
for (const html of sayfalar) {
  for (const m of html.matchAll(/["'(](\/_next\/static\/[^"'()\s]+\.js)/g)) betikler.add(m[1]);
}
const anahtarBicimi = /sb_secret_[A-Za-z0-9_-]{10,}/;
const sizdiMi = (metin) => anahtarBicimi.test(metin) || Boolean(gizli && metin.includes(gizli));
const vapidSizdiMi = (metin) => metin.includes("VAPID_PRIVATE_KEY") || Boolean(vapidGizli && metin.includes(vapidGizli));
let sizinti = 0;
let vapidSizinti = 0;
for (const yol of betikler) {
  const { govde } = await getir(yol);
  if (sizdiMi(govde)) {
    sizinti++;
    console.log(`    sızıntı: ${yol}`);
  }
  if (vapidSizdiMi(govde)) {
    vapidSizinti++;
    console.log(`    bildirim anahtarı: ${yol}`);
  }
}
for (const html of sayfalar) {
  if (sizdiMi(html)) sizinti++;
  if (vapidSizdiMi(html)) vapidSizinti++;
}
sonuc(betikler.size > 0, `${betikler.size} JS dosyası indirildi`);
sonuc(sizinti === 0, sizinti ? `${sizinti} dosyada secret key bulundu!` : "hiçbir sayfada ve JS dosyasında secret key yok");
if (!gizli) console.log("    (secret key ortamda yok; yalnızca anahtar biçimi arandı)");
sonuc(vapidSizinti === 0, vapidSizinti
  ? `${vapidSizinti} dosyada bildirim gizli anahtarı (VAPID_PRIVATE_KEY) bulundu!`
  : "hiçbir sayfada ve JS dosyasında bildirim gizli anahtarı (VAPID_PRIVATE_KEY) yok");
if (!vapidGizli) console.log("    (VAPID_PRIVATE_KEY ortamda yok; yalnızca değişkenin adı arandı)");

// ---------------------------------------------------------------------------
console.log("\n3) robots.txt ve zamanlanmış temizlik adresi");
const robots = await getir("/robots.txt");
sonuc(robots.yanit.status === 200 && /Disallow:\s*\/\s*$/m.test(robots.govde), "robots.txt: Disallow: /");
const cron = await getir("/api/cron/yetim-fotograflar");
sonuc(cron.yanit.status === 401 || cron.yanit.status === 500,
  `anahtarsız temizlik çağrısı reddedildi (${cron.yanit.status}${cron.yanit.status === 500 ? ": CRON_SECRET tanımlı değil" : ""})`);
const cronYanlis = await getir("/api/cron/yetim-fotograflar", { authorization: "Bearer yanlis" });
sonuc(cronYanlis.yanit.status === 401 || cronYanlis.yanit.status === 500,
  `yanlış anahtarlı temizlik çağrısı reddedildi (${cronYanlis.yanit.status})`);

// ---------------------------------------------------------------------------
if (eposta) {
  if (!url || !gizli) {
    console.error("\n--eposta için NEXT_PUBLIC_SUPABASE_URL ve SUPABASE_SECRET_KEY gerekli (--env-file=.env.local veya --yerel).");
    exit(1);
  }
  const supabase = createClient(url, gizli, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await supabase.auth.admin.generateLink({ type: "recovery", email: eposta });
  if (error) {
    console.error(`\nBağlantı üretilemedi (${eposta}):`, error.message);
    exit(1);
  }
  const kod = data.properties.hashed_token;
  const kacis = (s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

  for (const yol of ["/davet", "/sifre-yenile"]) {
    for (const [ad, ua] of [
      ["tarayıcı", "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Safari/604.1"],
      ["WhatsApp önizlemesi", "WhatsApp/2.24.1 i"],
    ]) {
      console.log(`\n4) ${yol} (${ad})`);
      const { yanit, govde } = await getir(`${yol}?t=${kod}`, { "user-agent": ua });
      const h = (n) => yanit.headers.get(n) ?? "";
      sonuc(yanit.status === 200, `sayfa açılıyor (${yanit.status})`);
      sonuc(h("cache-control").includes("no-store"), `Cache-Control: ${h("cache-control") || "yok"}`);
      sonuc(h("referrer-policy") === "no-referrer", `Referrer-Policy: ${h("referrer-policy") || "yok"}`);

      const alan = new RegExp(`<input[^>]*autoComplete="username"[^>]*value="${kacis(eposta)}"|<input[^>]*value="${kacis(eposta)}"[^>]*autoComplete="username"`, "i");
      sonuc(alan.test(govde), "e-posta formda, salt okunur username alanında");

      const basliklar = [...govde.matchAll(/<title[^>]*>([\s\S]*?)<\/title>/gi)].map((m) => m[1]);
      const metalar = [...govde.matchAll(/<meta\b[^>]*>/gi)].map((m) => m[0]);
      const head = govde.match(/<head[^>]*>([\s\S]*?)<\/head>/i)?.[1] ?? "";
      sonuc(basliklar.length > 0 && basliklar.every((t) => !t.includes(eposta)),
        `<title> (${basliklar.map((t) => `"${t}"`).join(", ")}) e-posta içermiyor`);
      sonuc(metalar.every((m) => !m.includes(eposta)), `${metalar.length} meta etiketinin hiçbiri e-posta içermiyor`);
      sonuc(!head.includes(eposta), "<head> e-posta içermiyor");
    }
  }

  const { data: hala, error: hataRpc } = await supabase.rpc("recovery_link_email", { p_token_hash: kod });
  console.log("\n4) Kod");
  sonuc(!hataRpc && hala === eposta, "sayfalar 4 kez açıldıktan sonra kod hâlâ geçerli (açmak kodu harcamıyor)");

  console.log("\n4) Geçersiz kod");
  const yanlis = await getir("/davet?t=gecersiz-kod");
  sonuc(!/autoComplete="username"/i.test(yanlis.govde), "geçersiz kodla e-posta alanı çıkmıyor");
}

console.log(hata ? `\n${hata} denetim BAŞARISIZ.` : "\nTüm denetimler geçti.");
exit(hata ? 1 : 0);
