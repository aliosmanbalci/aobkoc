import { tr } from "@/lib/i18n/tr";
import { haftaninGunu, gunEkle, parcalar, type Tarih } from "./hafta";

const ayAdi = (ay: number) => tr.tarih.aylar[ay - 1];

/** "16 Kasım" */
export function gunAy(t: Tarih): string {
  const { ay, gun } = parcalar(t);
  return `${gun} ${ayAdi(ay)}`;
}

/** "Pazartesi" */
export function gunAdi(t: Tarih): string {
  return tr.secenekler.gun[haftaninGunu(t)];
}

/** "Pzt" */
export function gunKisa(t: Tarih): string {
  return tr.tarih.gunKisa[haftaninGunu(t)];
}

/** "16–22 Kasım 2026", "29 Ekim – 4 Kasım 2026", "28 Aralık 2026 – 3 Ocak 2027" */
export function haftaAraligi(basi: Tarih): string {
  const a = parcalar(basi);
  const b = parcalar(gunEkle(basi, 6));
  if (a.yil !== b.yil) return `${a.gun} ${ayAdi(a.ay)} ${a.yil} – ${b.gun} ${ayAdi(b.ay)} ${b.yil}`;
  if (a.ay !== b.ay) return `${a.gun} ${ayAdi(a.ay)} – ${b.gun} ${ayAdi(b.ay)} ${b.yil}`;
  return `${a.gun}–${b.gun} ${ayAdi(b.ay)} ${b.yil}`;
}
