/**
 * Takvim günü ve hafta hesapları.
 *
 * Tarihler saatsiz "YYYY-MM-DD" metinleri olarak taşınır (Postgres `date` ile aynı biçim).
 * "Bugün" Türkiye saatine göre bulunur; geri kalan hesaplar saatsiz takvim aritmetiğidir,
 * bu yüzden sunucunun veya tarayıcının saat dilimi sonucu değiştiremez.
 */
import { TZDate } from "@date-fns/tz";
import { format } from "date-fns";

export const SAAT_DILIMI = "Europe/Istanbul";

/** "YYYY-MM-DD" */
export type Tarih = string;

/** 1 = Pazartesi … 7 = Pazar (profiles.week_start_day ile aynı). */
export type HaftaGunu = 1 | 2 | 3 | 4 | 5 | 6 | 7;

const GUN_MS = 86_400_000;
const BICIM = /^(\d{4})-(\d{2})-(\d{2})$/;

/** Takvimde gerçekten var olan bir "YYYY-MM-DD" mi? (ör. 2026-02-30 değil) */
export function tarihGecerli(deger: unknown): deger is Tarih {
  if (typeof deger !== "string") return false;
  const m = BICIM.exec(deger);
  if (!m) return false;
  const d = new Date(Date.UTC(+m[1], +m[2] - 1, +m[3]));
  return d.getUTCFullYear() === +m[1] && d.getUTCMonth() === +m[2] - 1 && d.getUTCDate() === +m[3];
}

export function haftaGunuGecerli(deger: unknown): deger is HaftaGunu {
  return Number.isInteger(deger) && (deger as number) >= 1 && (deger as number) <= 7;
}

function gunSayisi(t: Tarih): number {
  const m = BICIM.exec(t);
  if (!m) throw new RangeError(`Geçersiz tarih: ${t}`);
  return Date.UTC(+m[1], +m[2] - 1, +m[3]) / GUN_MS;
}

function tarihYap(gun: number): Tarih {
  return new Date(gun * GUN_MS).toISOString().slice(0, 10);
}

/** Verilen andaki Türkiye tarihi. */
export function bugun(simdi: Date = new Date()): Tarih {
  return format(new TZDate(simdi, SAAT_DILIMI), "yyyy-MM-dd");
}

export function gunEkle(t: Tarih, gun: number): Tarih {
  return tarihYap(gunSayisi(t) + gun);
}

/** b − a, gün olarak. */
export function gunFarki(a: Tarih, b: Tarih): number {
  return gunSayisi(b) - gunSayisi(a);
}

/** 1 = Pazartesi … 7 = Pazar */
export function haftaninGunu(t: Tarih): HaftaGunu {
  // 1970-01-01 Perşembe (4) idi.
  return ((((gunSayisi(t) + 3) % 7) + 7) % 7 + 1) as HaftaGunu;
}

/** t'yi içeren ve `baslangic` gününde başlayan haftanın ilk günü. */
export function haftaBasi(t: Tarih, baslangic: HaftaGunu): Tarih {
  return gunEkle(t, -((haftaninGunu(t) - baslangic + 7) % 7));
}

/** Haftanın 7 günü, sırayla. */
export function haftaGunleri(basi: Tarih): Tarih[] {
  return Array.from({ length: 7 }, (_, i) => gunEkle(basi, i));
}

export function haftaIcinde(t: Tarih, basi: Tarih): boolean {
  const fark = gunFarki(basi, t);
  return fark >= 0 && fark <= 6;
}

/** Ay (1–12), gün ve yıl. Biçimlendirme için. */
export function parcalar(t: Tarih): { yil: number; ay: number; gun: number } {
  const [yil, ay, gun] = t.split("-").map(Number);
  return { yil, ay, gun };
}

/**
 * Öğrencinin geçmiş görevleri değiştirebildiği gün sayısı. Veritabanındaki kuralla aynıdır
 * (guard_task_update / can_student_edit_task: tarih >= bugün − 2).
 */
export const KILIT_GUN = 2;

/** Görev tarihi `bugunT`'ye göre kilitli mi (bugün − 2'den eski)? İleriki günler kilitli değildir. */
export function kilitliMi(t: Tarih, bugunT: Tarih): boolean {
  return gunFarki(t, bugunT) > KILIT_GUN;
}

/** Sınav gününe kaç gün var (Türkiye tarihine göre): yarın 1, bugün 0, dün −1. */
export function sinavaKalanGun(sinav: Tarih, bugunT: Tarih): number {
  return gunFarki(bugunT, sinav);
}
