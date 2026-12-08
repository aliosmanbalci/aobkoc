// Bir öğrenciye ait veritabanında, depoda ve giriş sisteminde ne kaldığını sayar. YALNIZCA OKUR, hiçbir şey silmez.
// "Öğrenciyi sil"den sonra her satırın 0 olduğunu göstermek için.
//
// Kullanım (proje klasöründe):
//   node --env-file=.env.local scripts/ogrenci-izini-denetle.mjs <öğrenci-kimliği> [--eposta x@y]   → bulut
//   node scripts/ogrenci-izini-denetle.mjs --yerel <öğrenci-kimliği> [--eposta x@y]                → yerel Supabase
//
// Öğrenci kimliği koçun öğrenci sayfasının adresindedir (/koc/ogrenci/<kimlik>). E-posta verilmezse ve hesap hâlâ
// varsa hesaptan okunur; hesap silindikten sonra giriş kayıtlarını e-postaya göre de saymak için --eposta verin.

import { argv, exit } from "node:process";
import { createClient } from "@supabase/supabase-js";

const KOVA = "submission-photos";
const args = argv.slice(2);
const yerel = args.includes("--yerel");
const ei = args.indexOf("--eposta");
let eposta = ei >= 0 ? args[ei + 1] : undefined;
const id = args.find((a, i) => !a.startsWith("--") && (ei < 0 || i !== ei + 1));

if (!id || !/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(id)) {
  console.error("Kullanım: node --env-file=.env.local scripts/ogrenci-izini-denetle.mjs <öğrenci-kimliği> [--eposta x@y]");
  exit(1);
}

let url = process.env.NEXT_PUBLIC_SUPABASE_URL;
let key = process.env.SUPABASE_SECRET_KEY;
if (yerel) {
  const { yerelSupabase } = await import("./yerel-ortam.mjs");
  ({ url, gizli: key } = yerelSupabase());
}
if (!url || !key) {
  console.error("Hata: .env.local içinde NEXT_PUBLIC_SUPABASE_URL ve SUPABASE_SECRET_KEY olmalı.");
  exit(1);
}

const db = createClient(url, key, { auth: { persistSession: false, autoRefreshToken: false } });

function sonuc({ count, error }) {
  if (error) throw new Error(error.message);
  return count ?? 0;
}
const say = (tablo, secim, suzgec) => db.from(tablo).select(secim, { count: "exact", head: true }).match(suzgec);

/** Klasörün altındaki tüm dosyalar (alt klasörler dahil, sayfa sayfa). */
async function dosyalar(klasor) {
  const bulunan = [];
  const bakilacak = [klasor];
  while (bakilacak.length) {
    const yol = bakilacak.pop();
    for (let offset = 0; ; offset += 1000) {
      const { data, error } = await db.storage.from(KOVA).list(yol, { limit: 1000, offset });
      if (error) throw new Error(error.message);
      for (const o of data) (o.id === null ? bakilacak : bulunan).push(`${yol}/${o.name}`);
      if (data.length < 1000) break;
    }
  }
  return bulunan;
}

const { data: kullanici } = await db.auth.admin.getUserById(id);
eposta ??= kullanici?.user?.email ?? undefined;

const satirlar = [
  ["Giriş hesabı (auth.users)", kullanici?.user ? 1 : 0],
  ["Profil (profiles)", sonuc(await say("profiles", "id", { id }))],
  ["KVKK onayları (consents)", sonuc(await say("consents", "id", { user_id: id }))],
  ["Haftalar (weeks)", sonuc(await say("weeks", "id", { student_id: id }))],
  ["Koçun özel notları (week_coach_notes)", sonuc(await say("week_coach_notes", "id, weeks!inner(student_id)", { "weeks.student_id": id }))],
  ["Görevler (tasks)", sonuc(await say("tasks", "id", { student_id: id }))],
  ["Teslimler (submissions)", sonuc(await say("submissions", "id, tasks!inner(student_id)", { "tasks.student_id": id }))],
  ["Fotoğraf kayıtları (submission_photos)", sonuc(await db.from("submission_photos").select("id", { count: "exact", head: true }).like("storage_path", `${id}/%`))],
  ["Görevlerindeki yorumlar (comments)", sonuc(await say("comments", "id, tasks!inner(student_id)", { "tasks.student_id": id }))],
  ["Kendi yazdığı yorumlar (comments)", sonuc(await say("comments", "id", { author_id: id }))],
  ["Bildirim abonelikleri (push_subscriptions)", sonuc(await say("push_subscriptions", "id", { user_id: id }))],
  ["Bildirilen olaylar (notification_events)", sonuc(await say("notification_events", "id", { recipient_id: id }))],
];

const { data: denetim, error: denetimHatasi } = await db.rpc("auth_audit_log_count", { p_user: id, p_email: eposta });
if (denetimHatasi) throw new Error(denetimHatasi.message);
satirlar.push([`Giriş kayıtları (auth.audit_log_entries)${eposta ? "" : " [yalnızca kimliğe göre]"}`, denetim]);
satirlar.push([`Depodaki dosyalar (${KOVA}/${id.slice(0, 8)}…/)`, (await dosyalar(id)).length]);

console.log(`Supabase: ${url}`);
console.log(`Öğrenci: ${id}${eposta ? ` (${eposta})` : ""}\n`);
const genislik = Math.max(...satirlar.map(([ad]) => ad.length));
for (const [ad, n] of satirlar) console.log(`  ${ad.padEnd(genislik)}  ${String(n).padStart(4)}`);
const toplam = satirlar.reduce((t, [, n]) => t + n, 0);
console.log(`\n  ${"TOPLAM".padEnd(genislik)}  ${String(toplam).padStart(4)}`);
console.log(toplam === 0 ? "\nBu öğrenciye ait hiçbir iz kalmadı." : "\nBu öğrenciye ait veriler duruyor.");
