import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { tr } from "@/lib/i18n/tr";
import {
  ayrintiBicimi,
  ayrintiHatasi,
  BOS_AYRINTI,
  formDegerleri,
  formNeti,
  formuOku,
  netHesapla,
  ozetParcalari,
  soruAlanlariAcik,
  teslimBosMu,
  teslimVarMi,
  type AyrintiFormu,
} from "./kurallar";

const form = (f: Partial<AyrintiFormu>): AyrintiFormu => ({
  solved: "",
  correct: "",
  wrong: "",
  blank: "",
  minutes: "",
  note: "",
  ...f,
});

describe("netHesapla", () => {
  it("doğru − yanlış / 4", () => {
    expect(netHesapla(30, 8)).toBe(28);
    expect(netHesapla(10, 3)).toBe(9.25);
    expect(netHesapla(5, null)).toBe(5);
    expect(netHesapla(null, 4)).toBe(-1);
  });
  it("ikisi de boşsa null", () => {
    expect(netHesapla(null, null)).toBeNull();
  });
});

describe("soruAlanlariAcik", () => {
  it("soru çözümü, deneme ve paragrafta açık", () => {
    expect(soruAlanlariAcik({ type: "soru_cozumu", target_questions: null })).toBe(true);
    expect(soruAlanlariAcik({ type: "deneme", target_questions: null })).toBe(true);
    expect(soruAlanlariAcik({ type: "paragraf_okuma", target_questions: null })).toBe(true);
  });
  it("konu çalışma, video, tekrar ve diğerde kapalı", () => {
    for (const type of ["konu_calisma", "video_ders", "tekrar", "diger"] as const) {
      expect(soruAlanlariAcik({ type, target_questions: null })).toBe(false);
    }
  });
  it("koç soru hedefi girdiyse veya kayıtlı sayı varsa açık", () => {
    expect(soruAlanlariAcik({ type: "konu_calisma", target_questions: 20 })).toBe(true);
    expect(soruAlanlariAcik({ type: "tekrar", target_questions: null }, { ...BOS_AYRINTI, solved: 5 })).toBe(true);
  });
});

describe("ayrintiHatasi", () => {
  it("geçerli ayrıntı", () => {
    expect(ayrintiHatasi({ ...BOS_AYRINTI, solved: 40, correct: 30, wrong: 8, blank: 2, minutes: 50 })).toBeNull();
    expect(ayrintiHatasi(BOS_AYRINTI)).toBeNull();
    expect(ayrintiHatasi({ ...BOS_AYRINTI, solved: 20 })).toBeNull();
  });
  it("D + Y + B çözüleni geçemez; D/Y/B varken çözülen boş olamaz", () => {
    expect(ayrintiHatasi({ ...BOS_AYRINTI, solved: 20, correct: 30 })).toBe(tr.ogrenci.hatalar.tutarsiz);
    expect(ayrintiHatasi({ ...BOS_AYRINTI, correct: 5 })).toBe(tr.ogrenci.hatalar.tutarsiz);
    expect(ayrintiHatasi({ ...BOS_AYRINTI, blank: 0 })).toBe(tr.ogrenci.hatalar.tutarsiz);
  });
  it("sınırlar", () => {
    expect(ayrintiHatasi({ ...BOS_AYRINTI, solved: 1001 })).toBe(tr.ogrenci.hatalar.cokSoru);
    expect(ayrintiHatasi({ ...BOS_AYRINTI, minutes: 1441 })).toBe(tr.ogrenci.hatalar.cokSure);
    expect(ayrintiHatasi({ ...BOS_AYRINTI, note: "a".repeat(1001) })).toBe(tr.ogrenci.hatalar.uzunNot);
    expect(ayrintiHatasi({ ...BOS_AYRINTI, minutes: -1 })).toBe(tr.ogrenci.hatalar.sayi);
    expect(ayrintiHatasi({ ...BOS_AYRINTI, solved: 2.5 })).toBe(tr.ogrenci.hatalar.sayi);
  });
});

describe("formuOku", () => {
  it("boş alanlar null, not kırpılır", () => {
    expect(formuOku(form({ minutes: " 45 ", note: "  iyi  " }), true)).toEqual({
      deger: { ...BOS_AYRINTI, minutes: 45, note: "iyi" },
    });
  });
  it("çözülen boşsa D + Y + B toplamı yazılır", () => {
    expect(formuOku(form({ correct: "30", wrong: "8", blank: "2" }), true)).toEqual({
      deger: { ...BOS_AYRINTI, solved: 40, correct: 30, wrong: 8, blank: 2 },
    });
  });
  it("soru alanları kapalıysa yazılmaz", () => {
    expect(formuOku(form({ solved: "10", correct: "5", minutes: "30" }), false)).toEqual({
      deger: { ...BOS_AYRINTI, minutes: 30 },
    });
  });
  it("tam sayı olmayan değer hata verir", () => {
    expect(formuOku(form({ solved: "1,5" }), true)).toEqual({ hata: tr.ogrenci.hatalar.sayi });
    expect(formuOku(form({ minutes: "-3" }), true)).toEqual({ hata: tr.ogrenci.hatalar.sayi });
  });
  it("tutarsız sayılar hata verir", () => {
    expect(formuOku(form({ solved: "20", correct: "15", wrong: "6" }), true)).toEqual({ hata: tr.ogrenci.hatalar.tutarsiz });
  });
});

describe("formDegerleri ve formNeti", () => {
  it("kayıtlı teslimi forma çevirir", () => {
    expect(formDegerleri({ ...BOS_AYRINTI, solved: 40, note: "x" })).toEqual(form({ solved: "40", note: "x" }));
    expect(formDegerleri(null)).toEqual(form({}));
  });
  it("canlı net", () => {
    expect(formNeti(form({ correct: "30", wrong: "8" }))).toBe(28);
    expect(formNeti(form({}))).toBeNull();
    expect(formNeti(form({ correct: "abc" }))).toBeNull();
  });
});

describe("ozetParcalari", () => {
  it("soru, net ve süre", () => {
    expect(ozetParcalari({ ...BOS_AYRINTI, solved: 45, correct: 34, wrong: 6, net: 32.5, minutes: 60, fotografSayisi: 2 })).toEqual([
      "45 soru",
      "Net 32,5",
      "60 dk",
    ]);
    expect(ozetParcalari(null)).toEqual([]);
  });
});

describe("ayrintiBicimi", () => {
  it("doğru biçimi kabul eder, yanlışı reddeder", () => {
    expect(ayrintiBicimi(BOS_AYRINTI)).toBe(true);
    expect(ayrintiBicimi({ ...BOS_AYRINTI, solved: "5" })).toBe(false);
    expect(ayrintiBicimi({ ...BOS_AYRINTI, note: 5 })).toBe(false);
    expect(ayrintiBicimi({ solved: 5 })).toBe(false);
    expect(ayrintiBicimi(null)).toBe(false);
  });
});

describe("teslimBosMu", () => {
  it("veritabanındaki is_empty_submission ile aynı", () => {
    expect(teslimBosMu({})).toBe(true);
    expect(teslimBosMu({ ...BOS_AYRINTI, note: "   ", reason_if_failed: "", fotografSayisi: 0 })).toBe(true);
    expect(teslimBosMu({ minutes: 0 })).toBe(false);
    expect(teslimBosMu({ note: "x" })).toBe(false);
    expect(teslimBosMu({ reason_if_failed: "Hastaydım" })).toBe(false);
    expect(teslimBosMu({ fotografSayisi: 1 })).toBe(false);
  });
});

describe("sıkıştırma worker betiği", () => {
  it("public/kutuphane'deki kopya kurulu paketle aynı (paket güncellenince kopyayı da güncelleyin)", () => {
    const kopya = readFileSync("public/kutuphane/browser-image-compression.js", "utf8");
    const paket = readFileSync("node_modules/browser-image-compression/dist/browser-image-compression.js", "utf8");
    expect(kopya === paket).toBe(true);
  });
});

describe("teslimVarMi", () => {
  it("boş satır teslim sayılmaz", () => {
    expect(teslimVarMi(null)).toBe(false);
    expect(teslimVarMi({ ...BOS_AYRINTI, reason_if_failed: null, submission_photos: [{ count: 0 }] })).toBe(false);
    expect(teslimVarMi({ ...BOS_AYRINTI, submission_photos: [{ count: 2 }] })).toBe(true);
    expect(teslimVarMi({ ...BOS_AYRINTI, minutes: 30, submission_photos: [{ count: 0 }] })).toBe(true);
  });
});
