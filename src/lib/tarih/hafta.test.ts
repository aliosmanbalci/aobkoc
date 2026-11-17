import { describe, expect, it } from "vitest";
import { gunAdi, gunAy, haftaAraligi } from "./bicim";
import {
  bugun,
  gunEkle,
  gunFarki,
  haftaBasi,
  haftaGunleri,
  haftaIcinde,
  haftaninGunu,
  kilitliMi,
  sinavaKalanGun,
  tarihGecerli,
  type HaftaGunu,
} from "./hafta";

describe("tarihGecerli", () => {
  it("geçerli tarihleri kabul eder", () => {
    expect(tarihGecerli("2026-11-17")).toBe(true);
    expect(tarihGecerli("2028-02-29")).toBe(true); // artık yıl
  });
  it("biçimi bozuk veya takvimde olmayan tarihleri reddeder", () => {
    for (const t of ["2026-02-29", "2026-13-01", "2026-11-31", "2026-1-5", "17.11.2026", "", "abc"]) {
      expect(tarihGecerli(t), t).toBe(false);
    }
    expect(tarihGecerli(null)).toBe(false);
    expect(tarihGecerli(20261117)).toBe(false);
  });
});

describe("bugun (Türkiye saati)", () => {
  it("UTC'de hâlâ dün olsa bile Türkiye'deki tarihi verir", () => {
    // 16 Kasım 22:30 UTC = 17 Kasım 01:30 Türkiye
    expect(bugun(new Date("2026-11-16T22:30:00Z"))).toBe("2026-11-17");
  });
  it("Türkiye'de gece yarısından hemen önce hâlâ aynı gündür", () => {
    // 17 Kasım 20:59 UTC = 17 Kasım 23:59 Türkiye
    expect(bugun(new Date("2026-11-17T20:59:59Z"))).toBe("2026-11-17");
  });
  it("gece yarısı sınırı tam 21:00 UTC'dir (UTC+3)", () => {
    expect(bugun(new Date("2026-11-17T21:00:00Z"))).toBe("2026-11-18");
  });
  it("yaz aylarında da UTC+3 kullanır (Türkiye'de yaz saati yok)", () => {
    expect(bugun(new Date("2027-07-01T20:59:00Z"))).toBe("2027-07-01");
    expect(bugun(new Date("2027-07-01T21:00:00Z"))).toBe("2027-07-02");
  });
  it("yılbaşı gecesi", () => {
    expect(bugun(new Date("2026-12-31T21:30:00Z"))).toBe("2027-01-01");
  });
});

describe("gunEkle / gunFarki", () => {
  it("ay ve yıl sınırlarını geçer", () => {
    expect(gunEkle("2026-10-31", 1)).toBe("2026-11-01");
    expect(gunEkle("2026-12-31", 1)).toBe("2027-01-01");
    expect(gunEkle("2027-01-01", -1)).toBe("2026-12-31");
    expect(gunEkle("2028-02-28", 1)).toBe("2028-02-29");
    expect(gunEkle("2027-02-28", 1)).toBe("2027-03-01");
    expect(gunEkle("2026-11-17", 7)).toBe("2026-11-24");
    expect(gunEkle("2026-12-28", 7)).toBe("2027-01-04");
  });
  it("gün farkını verir", () => {
    expect(gunFarki("2026-12-28", "2027-01-03")).toBe(6);
    expect(gunFarki("2026-11-17", "2026-11-10")).toBe(-7);
  });
});

describe("haftaninGunu", () => {
  it("1 = Pazartesi … 7 = Pazar", () => {
    expect(haftaninGunu("2026-11-16")).toBe(1); // Pazartesi
    expect(haftaninGunu("2026-11-17")).toBe(2);
    expect(haftaninGunu("2026-11-21")).toBe(6);
    expect(haftaninGunu("2026-11-22")).toBe(7); // Pazar
    expect(haftaninGunu("2027-01-01")).toBe(5); // Cuma
    expect(haftaninGunu("1970-01-01")).toBe(4); // Perşembe
    expect(haftaninGunu("1969-12-31")).toBe(3); // Çarşamba (negatif gün sayısı)
  });
});

describe("haftaBasi", () => {
  it("Pazartesi başlangıçlı: haftanın her günü aynı Pazartesi'ye gider", () => {
    for (const g of haftaGunleri("2026-11-16")) {
      expect(haftaBasi(g, 1), g).toBe("2026-11-16");
    }
    expect(haftaBasi("2026-11-23", 1)).toBe("2026-11-23");
  });

  it("Pazar başlangıçlı", () => {
    expect(haftaBasi("2026-11-22", 7)).toBe("2026-11-22"); // Pazar kendisi
    expect(haftaBasi("2026-11-21", 7)).toBe("2026-11-15"); // Cumartesi → önceki Pazar
    expect(haftaBasi("2026-11-16", 7)).toBe("2026-11-15"); // Pazartesi → bir gün önceki Pazar
  });

  it("Çarşamba başlangıçlı", () => {
    expect(haftaBasi("2026-11-18", 3)).toBe("2026-11-18"); // Çarşamba
    expect(haftaBasi("2026-11-17", 3)).toBe("2026-11-11"); // Salı → önceki Çarşamba
    expect(haftaBasi("2026-11-24", 3)).toBe("2026-11-18");
  });

  it("Cumartesi başlangıçlı", () => {
    expect(haftaBasi("2026-11-20", 6)).toBe("2026-11-14");
    expect(haftaBasi("2026-11-21", 6)).toBe("2026-11-21");
  });

  it("ay geçişi: hafta önceki ayda başlar", () => {
    expect(haftaBasi("2026-11-02", 4)).toBe("2026-10-29"); // Perşembe başlangıçlı
    expect(haftaGunleri("2026-10-29")).toEqual([
      "2026-10-29", "2026-10-30", "2026-10-31", "2026-11-01", "2026-11-02", "2026-11-03", "2026-11-04",
    ]);
    expect(haftaBasi("2026-03-01", 1)).toBe("2026-02-23");
  });

  it("yıl geçişi", () => {
    expect(haftaBasi("2027-01-03", 1)).toBe("2026-12-28");
    expect(haftaBasi("2027-01-01", 7)).toBe("2026-12-27");
    expect(haftaGunleri("2026-12-28")).toEqual([
      "2026-12-28", "2026-12-29", "2026-12-30", "2026-12-31", "2027-01-01", "2027-01-02", "2027-01-03",
    ]);
  });

  it("artık yıl Şubat'ı", () => {
    expect(haftaBasi("2028-03-01", 2)).toBe("2028-02-29"); // 29 Şubat 2028 Salı
    expect(haftaGunleri("2028-02-29")[6]).toBe("2028-03-06");
  });

  it("her başlangıç gününde: sonuç o gündür, girişten en fazla 6 gün öncedir", () => {
    const gunler = haftaGunleri("2026-12-26").concat(haftaGunleri("2027-01-02"));
    for (const bas of [1, 2, 3, 4, 5, 6, 7] as HaftaGunu[]) {
      for (const g of gunler) {
        const b = haftaBasi(g, bas);
        expect(haftaninGunu(b)).toBe(bas);
        expect(gunFarki(b, g)).toBeGreaterThanOrEqual(0);
        expect(gunFarki(b, g)).toBeLessThanOrEqual(6);
        expect(haftaIcinde(g, b)).toBe(true);
      }
    }
  });

  it("önceki ve sonraki hafta 7 gün uzaklıktadır ve kendi başlangıçlarıdır", () => {
    const basi = haftaBasi("2026-12-31", 3);
    expect(haftaBasi(gunEkle(basi, -7), 3)).toBe(gunEkle(basi, -7));
    expect(haftaBasi(gunEkle(basi, 7), 3)).toBe(gunEkle(basi, 7));
  });
});

describe("haftaIcinde", () => {
  it("başlangıç ve 6 gün sonrası dahil, öncesi ve 7. gün hariç", () => {
    expect(haftaIcinde("2026-11-16", "2026-11-16")).toBe(true);
    expect(haftaIcinde("2026-11-22", "2026-11-16")).toBe(true);
    expect(haftaIcinde("2026-11-23", "2026-11-16")).toBe(false);
    expect(haftaIcinde("2026-11-15", "2026-11-16")).toBe(false);
  });
});

describe("kilitliMi (2 gün kilidi)", () => {
  it("bugün, dün ve 2 gün öncesi açık; 3 gün öncesi kilitli", () => {
    expect(kilitliMi("2026-11-17", "2026-11-17")).toBe(false);
    expect(kilitliMi("2026-11-16", "2026-11-17")).toBe(false);
    expect(kilitliMi("2026-11-15", "2026-11-17")).toBe(false);
    expect(kilitliMi("2026-11-14", "2026-11-17")).toBe(true);
    expect(kilitliMi("2025-11-17", "2026-11-17")).toBe(true);
  });
  it("ileriki günler kilitli değildir", () => {
    expect(kilitliMi("2026-11-18", "2026-11-17")).toBe(false);
    expect(kilitliMi("2026-12-31", "2026-11-17")).toBe(false);
  });
  it("ay ve yıl sınırını geçer", () => {
    expect(kilitliMi("2026-12-30", "2027-01-01")).toBe(false);
    expect(kilitliMi("2026-12-29", "2027-01-01")).toBe(true);
    expect(kilitliMi("2026-02-27", "2026-03-02")).toBe(true);
    expect(kilitliMi("2026-02-28", "2026-03-02")).toBe(false);
  });
  it("Türkiye saatiyle gece yarısında kilit bir gün ilerler", () => {
    // 17 Kasım 23:59 (TR) → 14 Kasım kilitli, 15 Kasım açık; 18 Kasım 00:00 (TR) → 15 Kasım da kilitli
    expect(kilitliMi("2026-11-15", bugun(new Date("2026-11-17T20:59:00Z")))).toBe(false);
    expect(kilitliMi("2026-11-15", bugun(new Date("2026-11-17T21:00:00Z")))).toBe(true);
  });
});

describe("sinavaKalanGun", () => {
  it("gün farkını verir", () => {
    expect(sinavaKalanGun("2027-06-19", "2026-11-17")).toBe(214);
    expect(sinavaKalanGun("2026-11-18", "2026-11-17")).toBe(1);
    expect(sinavaKalanGun("2026-11-17", "2026-11-17")).toBe(0);
    expect(sinavaKalanGun("2026-11-16", "2026-11-17")).toBe(-1);
  });

  it("yıl ve artık yıl geçişini doğru sayar", () => {
    expect(sinavaKalanGun("2027-01-01", "2026-12-31")).toBe(1);
    expect(sinavaKalanGun("2028-03-01", "2028-02-28")).toBe(2); // 2028 artık yıl
  });

  it("Türkiye gece yarısında bir gün azalır (sunucu saati UTC olsa da)", () => {
    // 20:59 UTC = 23:59 İstanbul (17 Kasım); 21:00 UTC = 00:00 İstanbul (18 Kasım)
    const once = bugun(new Date("2026-11-17T20:59:00Z"));
    const sonra = bugun(new Date("2026-11-17T21:00:00Z"));
    expect(sinavaKalanGun("2026-11-20", once)).toBe(3);
    expect(sinavaKalanGun("2026-11-20", sonra)).toBe(2);
  });
});

describe("biçimlendirme", () => {
  it("hafta aralığı", () => {
    expect(haftaAraligi("2026-11-16")).toBe("16–22 Kasım 2026");
    expect(haftaAraligi("2026-10-29")).toBe("29 Ekim – 4 Kasım 2026");
    expect(haftaAraligi("2026-12-28")).toBe("28 Aralık 2026 – 3 Ocak 2027");
  });
  it("gün adı ve tarih", () => {
    expect(gunAdi("2026-11-17")).toBe("Salı");
    expect(gunAy("2026-11-17")).toBe("17 Kasım");
    expect(gunAy("2027-01-01")).toBe("1 Ocak");
  });
});
