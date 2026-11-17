import { describe, expect, it } from "vitest";
import { geriSayim } from "./geri-sayim";

describe("geriSayim", () => {
  it("tarih yoksa hiçbir şey göstermez", () => {
    expect(geriSayim(null, "2026-11-17")).toBeNull();
  });

  it("2 gün ve üstünde gün sayısını gösterir", () => {
    expect(geriSayim("2027-06-19", "2026-11-17")).toEqual({ tur: "gun", gun: 214 });
    expect(geriSayim("2026-11-19", "2026-11-17")).toEqual({ tur: "gun", gun: 2 });
  });

  it("bir gün kala 'yarın' der", () => {
    expect(geriSayim("2026-11-18", "2026-11-17")).toEqual({ tur: "yarin" });
  });

  it("sınavın iki gününde 'Sınav zamanı' der", () => {
    expect(geriSayim("2026-11-17", "2026-11-17")).toEqual({ tur: "sinav" });
    expect(geriSayim("2026-11-16", "2026-11-17")).toEqual({ tur: "sinav" });
  });

  it("sınavdan sonra hiçbir şey göstermez", () => {
    expect(geriSayim("2026-11-15", "2026-11-17")).toBeNull();
    expect(geriSayim("2025-06-21", "2026-11-17")).toBeNull();
  });
});
