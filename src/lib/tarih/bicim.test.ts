import { describe, expect, it } from "vitest";
import { anMetni, gunAyYil, haftaAraligi, kisaGunAy } from "./bicim";

describe("anMetni (Türkiye saati)", () => {
  // 17 Kasım 2026 15:00 Türkiye saati = 12:00 UTC
  const simdi = new Date("2026-11-17T12:00:00Z");

  it("bir dakikadan yeni: Az önce", () => {
    expect(anMetni("2026-11-17T11:59:30Z", simdi)).toBe("Az önce");
  });
  it("bir saatten yeni: dakika", () => {
    expect(anMetni("2026-11-17T11:48:00Z", simdi)).toBe("12 dk önce");
  });
  it("aynı gün: Bugün ve saat (Türkiye saatiyle)", () => {
    expect(anMetni("2026-11-17T06:05:00Z", simdi)).toBe("Bugün 09:05");
  });
  it("gece yarısı sınırı Türkiye saatine göre", () => {
    // 16 Kasım 21:30 UTC = 17 Kasım 00:30 Türkiye: bugün
    expect(anMetni("2026-11-16T21:30:00Z", simdi)).toBe("Bugün 00:30");
    // 16 Kasım 20:30 UTC = 16 Kasım 23:30 Türkiye: dün
    expect(anMetni("2026-11-16T20:30:00Z", simdi)).toBe("Dün 23:30");
  });
  it("daha eski: gün ay saat; başka yıl: yıl da yazılır", () => {
    expect(anMetni("2026-11-14T07:10:00Z", simdi)).toBe("14 Kasım 10:10");
    expect(anMetni("2025-12-28T06:10:00Z", simdi)).toBe("28 Aralık 2025 09:10");
  });
});

describe("kısa biçimler", () => {
  it("kisaGunAy", () => {
    expect(kisaGunAy("2026-11-16")).toBe("Pzt 16 Kasım");
  });
  it("gunAyYil", () => {
    expect(gunAyYil("2027-06-19")).toBe("19 Haziran 2027");
  });
  it("haftaAraligi", () => {
    expect(haftaAraligi("2026-11-16")).toBe("16–22 Kasım 2026");
  });
});
