import { describe, expect, it } from "vitest";
import { tr } from "@/lib/i18n/tr";
import { durumGecerli, durumHatasi, gunDurumu, ilerleme, type GorevDurumu } from "./durum";

const g = (...durumlar: GorevDurumu[]) => durumlar.map((status) => ({ status }));

describe("ilerleme", () => {
  it("yalnızca tamamlananları sayar", () => {
    expect(ilerleme(g("tamamlandi", "kismen", "bekliyor", "yapilamadi"))).toEqual({ tamamlanan: 1, toplam: 4, yuzde: 25 });
  });
  it("görev yoksa sıfır", () => {
    expect(ilerleme([])).toEqual({ tamamlanan: 0, toplam: 0, yuzde: 0 });
  });
  it("yüzdeyi yuvarlar", () => {
    expect(ilerleme(g("tamamlandi", "bekliyor", "bekliyor")).yuzde).toBe(33);
    expect(ilerleme(g("tamamlandi", "tamamlandi", "bekliyor")).yuzde).toBe(67);
  });
});

describe("gunDurumu", () => {
  const bugunT = "2026-11-17";
  const dun = "2026-11-16";
  const yarin = "2026-11-18";

  it("görev yoksa boş", () => {
    expect(gunDurumu([], dun, bugunT)).toBe("bos");
    expect(gunDurumu([], bugunT, bugunT)).toBe("bos");
  });
  it("hepsi tamamlandıysa tamam (her gün)", () => {
    expect(gunDurumu(["tamamlandi", "tamamlandi"], dun, bugunT)).toBe("tamam");
    expect(gunDurumu(["tamamlandi"], bugunT, bugunT)).toBe("tamam");
    expect(gunDurumu(["tamamlandi"], yarin, bugunT)).toBe("tamam");
  });
  it("geçmiş günde bekleyen görev varsa geride", () => {
    expect(gunDurumu(["tamamlandi", "bekliyor"], dun, bugunT)).toBe("geride");
    expect(gunDurumu(["bekliyor"], dun, bugunT)).toBe("geride");
  });
  it("yapılamadı varsa geride (bugün de)", () => {
    expect(gunDurumu(["tamamlandi", "yapilamadi"], bugunT, bugunT)).toBe("geride");
    expect(gunDurumu(["yapilamadi"], dun, bugunT)).toBe("geride");
  });
  it("geçmiş gün yalnızca tamamlandı/kısmen ise kısmen", () => {
    expect(gunDurumu(["tamamlandi", "kismen"], dun, bugunT)).toBe("kismen");
  });
  it("bugün veya ileride en az biri işaretliyse devam", () => {
    expect(gunDurumu(["tamamlandi", "bekliyor"], bugunT, bugunT)).toBe("devam");
    expect(gunDurumu(["kismen"], yarin, bugunT)).toBe("devam");
  });
  it("bugün veya ileride hiçbiri işaretlenmediyse bekliyor", () => {
    expect(gunDurumu(["bekliyor", "bekliyor"], bugunT, bugunT)).toBe("bekliyor");
    expect(gunDurumu(["bekliyor"], yarin, bugunT)).toBe("bekliyor");
  });
});

describe("durumGecerli", () => {
  it("yalnızca enum değerlerini kabul eder", () => {
    expect(durumGecerli("tamamlandi")).toBe(true);
    expect(durumGecerli("bekliyor")).toBe(true);
    expect(durumGecerli("Tamamlandı")).toBe(false);
    expect(durumGecerli(undefined)).toBe(false);
  });
});

describe("durumHatasi", () => {
  it("veritabanı kodlarını Türkçe mesaja çevirir", () => {
    expect(durumHatasi("42501")).toBe(tr.ogrenci.hatalar.kilitli);
    expect(durumHatasi("YK003")).toBe(tr.ogrenci.hatalar.fotograf);
    expect(durumHatasi("YK004")).toBe(tr.ogrenci.hatalar.neden);
    expect(durumHatasi("22001")).toBe(tr.ogrenci.hatalar.uzun);
    expect(durumHatasi("P0002")).toBe(tr.ogrenci.hatalar.gorevBulunamadi);
    expect(durumHatasi("YK005")).toBe(tr.ogrenci.hatalar.sonFotograf);
    expect(durumHatasi("YK006")).toBe(tr.ogrenci.hatalar.tutarsiz);
    expect(durumHatasi("22003")).toBe(tr.ogrenci.hatalar.sayi);
    expect(durumHatasi("22023")).toBe(tr.ogrenci.hatalar.sayi);
    expect(durumHatasi("23514")).toBe(tr.ogrenci.hatalar.fotografSiniri);
  });
  it("bilinmeyen kod için null döner", () => {
    expect(durumHatasi("XX000")).toBeNull();
    expect(durumHatasi(undefined)).toBeNull();
  });
});
