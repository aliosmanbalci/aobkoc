import { describe, expect, it } from "vitest";
import { tr } from "@/lib/i18n/tr";
import { alanDogrula, alanZorunluMu } from "./alan";

describe("alanZorunluMu", () => {
  it("9. ve 10. sınıfta isteğe bağlıdır", () => {
    expect(alanZorunluMu("9")).toBe(false);
    expect(alanZorunluMu("10")).toBe(false);
  });
  it("11, 12 ve mezunda zorunludur", () => {
    expect(alanZorunluMu("11")).toBe(true);
    expect(alanZorunluMu("12")).toBe(true);
    expect(alanZorunluMu("mezun")).toBe(true);
  });
  it("sınıf seçilmemiş veya bilinmiyorsa zorunludur", () => {
    expect(alanZorunluMu("")).toBe(true);
    expect(alanZorunluMu(null)).toBe(true);
    expect(alanZorunluMu(undefined)).toBe(true);
    expect(alanZorunluMu("8")).toBe(true);
  });
  it("sınıf listesindeki her değer için tanımlıdır", () => {
    const istegeBagli = Object.keys(tr.secenekler.sinif).filter((s) => !alanZorunluMu(s));
    expect(istegeBagli).toEqual(["9", "10"]);
  });
});

describe("alanDogrula", () => {
  it("9–10'da boş alan null olarak kabul edilir", () => {
    expect(alanDogrula("9", "")).toEqual({ alan: null });
    expect(alanDogrula("10", "")).toEqual({ alan: null });
  });
  it("9–10'da alan yine seçilebilir", () => {
    expect(alanDogrula("10", "SAY")).toEqual({ alan: "SAY" });
  });
  it("11 ve sonrasında boş alan reddedilir", () => {
    expect(alanDogrula("11", "")).toEqual({ hata: tr.koc.hatalar.alan });
    expect(alanDogrula("mezun", "")).toEqual({ hata: tr.koc.hatalar.alan });
    expect(alanDogrula("12", "EA")).toEqual({ alan: "EA" });
  });
  it("geçersiz alan her sınıfta reddedilir", () => {
    expect(alanDogrula("9", "XYZ")).toEqual({ hata: tr.koc.hatalar.alan });
    expect(alanDogrula("11", "toString")).toEqual({ hata: tr.koc.hatalar.alan });
  });
});
