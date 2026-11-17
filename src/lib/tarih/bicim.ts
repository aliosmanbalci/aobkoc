import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";
import { tr } from "@/lib/i18n/tr";
import { bugun, gunFarki, haftaninGunu, gunEkle, parcalar, SAAT_DILIMI, type Tarih } from "./hafta";

const ayAdi = (ay: number) => tr.tarih.aylar[ay - 1];

/** "16 Kasım" */
export function gunAy(t: Tarih): string {
  const { ay, gun } = parcalar(t);
  return `${gun} ${ayAdi(ay)}`;
}

/** "19 Haziran 2027" */
export function gunAyYil(t: Tarih): string {
  return `${gunAy(t)} ${parcalar(t).yil}`;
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

/** "Pzt 16 Kasım" (kısa gün adı + gün ay) */
export function kisaGunAy(t: Tarih): string {
  return `${gunKisa(t)} ${gunAy(t)}`;
}

/**
 * Bir anın (ISO zaman damgası) Türkiye saatine göre kısa metni:
 * "Az önce", "12 dk önce", "Bugün 14:05", "Dün 21:40", "15 Kasım 09:10", başka yıldaysa "28 Aralık 2025 09:10".
 */
export function anMetni(iso: string, simdi: Date = new Date()): string {
  const an = new Date(iso);
  const dakika = Math.floor((simdi.getTime() - an.getTime()) / 60_000);
  if (dakika >= 0 && dakika < 1) return tr.tarih.azOnce;
  if (dakika >= 1 && dakika < 60) return tr.tarih.dakikaOnce(dakika);

  const gun = bugun(an);
  const bugunT = bugun(simdi);
  const saat = format(new TZDate(an, SAAT_DILIMI), "HH:mm");
  const fark = gunFarki(gun, bugunT);
  if (fark === 0) return tr.tarih.bugunSaat(saat);
  if (fark === 1) return tr.tarih.dunSaat(saat);
  const yil = parcalar(gun).yil;
  return yil === parcalar(bugunT).yil ? `${gunAy(gun)} ${saat}` : `${gunAy(gun)} ${yil} ${saat}`;
}
