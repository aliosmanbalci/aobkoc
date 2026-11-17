import { describe, expect, it } from "vitest";
import { adEslesiyor } from "./ad-onayi";

describe("adEslesiyor", () => {
  it("birebir aynı ad eşleşir", () => {
    expect(adEslesiyor("Ayşe Yılmaz", "Ayşe Yılmaz")).toBe(true);
  });

  it("büyük/küçük harf ve boşluklar önemsenmez", () => {
    expect(adEslesiyor("  ayşe   yılmaz ", "Ayşe Yılmaz")).toBe(true);
    expect(adEslesiyor("AYŞE YILMAZ", "Ayşe Yılmaz")).toBe(true);
  });

  it("Türkçe İ/i ve I/ı doğru eşleşir", () => {
    expect(adEslesiyor("İREM IŞIK", "irem ışık")).toBe(true);
    expect(adEslesiyor("irem işik", "İrem Işık")).toBe(false);
  });

  it("farklı harf eşleşmez (Türkçe karakterler gevşetilmez)", () => {
    expect(adEslesiyor("Ayse Yilmaz", "Ayşe Yılmaz")).toBe(false);
    expect(adEslesiyor("Ayşe", "Ayşe Yılmaz")).toBe(false);
  });

  it("boş ad hiçbir şeyle eşleşmez", () => {
    expect(adEslesiyor("", "")).toBe(false);
    expect(adEslesiyor("   ", "  ")).toBe(false);
  });

  it("ayrışık yazılmış (NFD) Türkçe harf eşleşir", () => {
    expect(adEslesiyor("Ayşe".normalize("NFD"), "Ayşe")).toBe(true);
  });
});
