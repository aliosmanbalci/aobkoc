import { describe, expect, it } from "vitest";
import { sinavTarihiOzeti, uygulamaPlani } from "./sinav-tarihi";

describe("sinavTarihiOzeti", () => {
  it("hepsinde aynı tarih varsa ortak tarihi verir", () => {
    expect(sinavTarihiOzeti(["2027-06-19", "2027-06-19"])).toEqual({ toplam: 2, bos: 0, ortak: "2027-06-19" });
  });
  it("tarihi olmayan varsa ortak tarih yoktur ve boşlar sayılır", () => {
    expect(sinavTarihiOzeti(["2027-06-19", null, null])).toEqual({ toplam: 3, bos: 2, ortak: null });
  });
  it("farklı tarihler varsa ortak tarih yoktur", () => {
    expect(sinavTarihiOzeti(["2027-06-19", "2027-06-26"])).toEqual({ toplam: 2, bos: 0, ortak: null });
  });
  it("öğrenci yoksa", () => {
    expect(sinavTarihiOzeti([])).toEqual({ toplam: 0, bos: 0, ortak: null });
  });
});

describe("uygulamaPlani", () => {
  it("boş, farklı ve aynı tarihleri ayırır", () => {
    expect(uygulamaPlani(["2027-06-19", null, "2027-06-26", null], "2027-06-19")).toEqual({ bos: 2, farkli: 1, ayni: 1 });
  });
  it("hepsi aynıysa değişecek bir şey yoktur", () => {
    expect(uygulamaPlani(["2027-06-19"], "2027-06-19")).toEqual({ bos: 0, farkli: 0, ayni: 1 });
  });
});
