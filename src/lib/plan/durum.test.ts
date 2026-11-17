import { describe, expect, it } from "vitest";
import { tr } from "@/lib/i18n/tr";
import {
  durumGecerli,
  durumHatasi,
  gorevGeride,
  gunDurumu,
  ilerleme,
  incelemeHatasi,
  sonGunlerOzeti,
  type GorevDurumu,
} from "./durum";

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

describe("gorevGeride", () => {
  const bugunT = "2026-11-17";
  it("yapılamadı her gün geride", () => {
    expect(gorevGeride("yapilamadi", "2026-11-18", bugunT)).toBe(true);
    expect(gorevGeride("yapilamadi", bugunT, bugunT)).toBe(true);
  });
  it("geçmiş günde bekleyen geride; bugün ve ileride değil", () => {
    expect(gorevGeride("bekliyor", "2026-11-16", bugunT)).toBe(true);
    expect(gorevGeride("bekliyor", bugunT, bugunT)).toBe(false);
    expect(gorevGeride("bekliyor", "2026-11-18", bugunT)).toBe(false);
  });
  it("tamamlandı ve kısmen geride değil", () => {
    expect(gorevGeride("tamamlandi", "2026-11-10", bugunT)).toBe(false);
    expect(gorevGeride("kismen", "2026-11-10", bugunT)).toBe(false);
  });
  it("gunDurumu ile tutarlı: günde geride görev varsa gün geride", () => {
    for (const d of ["bekliyor", "kismen", "yapilamadi", "tamamlandi"] as const) {
      for (const tarih of ["2026-11-16", bugunT, "2026-11-18"]) {
        const durumlar: GorevDurumu[] = ["tamamlandi", d];
        expect(gunDurumu(durumlar, tarih, bugunT) === "geride").toBe(durumlar.some((x) => gorevGeride(x, tarih, bugunT)));
      }
    }
  });
});

describe("sonGunlerOzeti (Geride kalanlar)", () => {
  const bugunT = "2026-11-17";
  const dun = "2026-11-16";
  const onceki = "2026-11-15";
  const gorev = (date: string, status: GorevDurumu) => ({ date, status });

  it("yalnızca dün ve önceki gün sayılır (bugün ve daha eskisi değil)", () => {
    const ozet = sonGunlerOzeti(
      [gorev(bugunT, "bekliyor"), gorev("2026-11-14", "bekliyor"), gorev(dun, "tamamlandi"), gorev(onceki, "bekliyor")],
      bugunT,
    );
    expect(ozet).toEqual({ geride: false, puan: 1, toplam: 2 });
  });
  it("yarısından azı yapıldıysa geride", () => {
    expect(sonGunlerOzeti([gorev(dun, "tamamlandi"), gorev(dun, "bekliyor"), gorev(onceki, "yapilamadi")], bugunT)).toEqual({
      geride: true,
      puan: 1,
      toplam: 3,
    });
  });
  it("tam yarısı geride sayılmaz", () => {
    expect(sonGunlerOzeti([gorev(dun, "tamamlandi"), gorev(onceki, "bekliyor")], bugunT).geride).toBe(false);
  });
  it("kısmen yarım puan sayılır", () => {
    // 2 kısmen = 1 puan, 4 görevin yarısından az → geride
    expect(sonGunlerOzeti([gorev(dun, "kismen"), gorev(dun, "kismen"), gorev(onceki, "bekliyor"), gorev(onceki, "bekliyor")], bugunT)).toEqual({
      geride: true,
      puan: 1,
      toplam: 4,
    });
    // 1 tamamlandı + 2 kısmen = 2 puan, 4 görevin yarısı → geride değil
    expect(
      sonGunlerOzeti([gorev(dun, "tamamlandi"), gorev(dun, "kismen"), gorev(onceki, "kismen"), gorev(onceki, "yapilamadi")], bugunT)
        .geride,
    ).toBe(false);
  });
  it("bu iki günde görevi yoksa geride değil", () => {
    expect(sonGunlerOzeti([gorev(bugunT, "bekliyor")], bugunT)).toEqual({ geride: false, puan: 0, toplam: 0 });
    expect(sonGunlerOzeti([], bugunT).geride).toBe(false);
  });
  it("ay ve yıl geçişinde doğru günlere bakar", () => {
    expect(
      sonGunlerOzeti([gorev("2026-12-31", "tamamlandi"), gorev("2026-12-30", "bekliyor"), gorev("2026-12-29", "bekliyor")], "2027-01-01"),
    ).toEqual({ geride: false, puan: 1, toplam: 2 });
  });
});

describe("incelemeHatasi", () => {
  it("inceleme kodlarını Türkçe mesaja çevirir", () => {
    expect(incelemeHatasi("YK007")).toBe(tr.inceleme.hatalar.degisti);
    expect(incelemeHatasi("YK008")).toBe(tr.inceleme.hatalar.isaretlenmedi);
    expect(incelemeHatasi("YK009")).toBe(tr.inceleme.hatalar.kopyaGunu);
    expect(incelemeHatasi("YK010")).toBe(tr.inceleme.hatalar.zatenKopya);
    expect(incelemeHatasi("YK012")).toBe(tr.inceleme.hatalar.cakisma);
    expect(incelemeHatasi("P0002")).toBe(tr.inceleme.hatalar.bulunamadi);
    expect(incelemeHatasi("XX000")).toBeNull();
  });
});
