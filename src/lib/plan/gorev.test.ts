import { describe, expect, it } from "vitest";
import { tr } from "@/lib/i18n/tr";
import { dersAdi, dersDegeriCoz, dersEtiketi, gorevFormuOku, silinebilir } from "./gorev";

function form(alanlar: Record<string, string>) {
  const f = new FormData();
  for (const [k, v] of Object.entries(alanlar)) f.set(k, v);
  return f;
}

describe("ders adları", () => {
  it("listedeki kodu Türkçe adıyla gösterir", () => {
    expect(dersAdi("matematik", "TYT")).toBe("Matematik");
    expect(dersAdi("tarih_1", "AYT")).toBe("Tarih-1");
    expect(dersEtiketi({ exam: "AYT", subject: "edebiyat" })).toBe("AYT · Türk Dili ve Edebiyatı");
  });
  it("her sınavda en başta Genel Deneme vardır (kod: genel)", () => {
    for (const s of ["TYT", "AYT", "YDT"] as const) {
      expect(Object.keys(tr.dersler[s])[0]).toBe("genel");
      expect(dersEtiketi({ exam: s, subject: "genel" })).toBe(`${s} · Genel Deneme`);
    }
    expect(dersDegeriCoz("AYT:genel")).toEqual({ exam: "AYT", subject: "genel" });
  });
  it("listede olmayan değeri olduğu gibi gösterir", () => {
    expect(dersAdi("Matematik", "TYT")).toBe("Matematik");
    expect(dersAdi("Rehberlik", null)).toBe("Rehberlik");
    expect(dersEtiketi({ exam: null, subject: "Rehberlik" })).toBe("Rehberlik");
  });
  it("seçim değerini çözer", () => {
    expect(dersDegeriCoz("TYT:matematik")).toEqual({ exam: "TYT", subject: "matematik" });
    expect(dersDegeriCoz(":Rehberlik")).toEqual({ exam: null, subject: "Rehberlik" });
    expect(dersDegeriCoz("XYZ:matematik")).toBeNull();
    expect(dersDegeriCoz("TYT:")).toBeNull();
    expect(dersDegeriCoz("")).toBeNull();
  });
});

describe("gorevFormuOku", () => {
  const temel = { ders: "TYT:matematik", aciklama: "Problemler testi 1–3", tarih: "2026-11-17" };

  it("yalnızca ders ve açıklamayla geçerli görev", () => {
    const s = gorevFormuOku(form(temel));
    expect(s.hata).toBeNull();
    expect(s.girdi).toEqual({
      date: "2026-11-17",
      exam: "TYT",
      subject: "matematik",
      topic: null,
      type: "diger",
      target_questions: null,
      target_minutes: null,
      resource: null,
      description: "Problemler testi 1–3",
      photo_required: false,
    });
  });

  it("tüm alanlar dolu", () => {
    const s = gorevFormuOku(
      form({ ...temel, konu: " Problemler ", tur: "soru_cozumu", hedefSoru: "60", hedefDakika: "45", kaynak: "X Yayınları", fotograf: "on" }),
    );
    expect(s.girdi).toMatchObject({
      topic: "Problemler",
      type: "soru_cozumu",
      target_questions: 60,
      target_minutes: 45,
      resource: "X Yayınları",
      photo_required: true,
    });
  });

  it("ders veya açıklama yoksa hata", () => {
    expect(gorevFormuOku(form({ ...temel, ders: "" })).hata).toBe(tr.plan.hatalar.ders);
    expect(gorevFormuOku(form({ ...temel, aciklama: "   " })).hata).toBe(tr.plan.hatalar.aciklama);
  });

  it("geçersiz hedef veya tarih reddedilir", () => {
    expect(gorevFormuOku(form({ ...temel, hedefSoru: "-1" })).hata).toBe(tr.plan.hatalar.sayi);
    expect(gorevFormuOku(form({ ...temel, hedefDakika: "2.5" })).hata).toBe(tr.plan.hatalar.sayi);
    expect(gorevFormuOku(form({ ...temel, tarih: "2026-02-30" })).hata).toBe(tr.plan.hatalar.gun);
  });

  it("çok uzun metin reddedilir", () => {
    expect(gorevFormuOku(form({ ...temel, aciklama: "a".repeat(1001) })).hata).toBe(tr.plan.hatalar.uzun);
  });
});

describe("silinebilir (koçun görev silme kuralı)", () => {
  it("yalnızca bekleyen ve teslimi olmayan görev silinir", () => {
    expect(silinebilir({ status: "bekliyor", teslimVar: false })).toBe(true);
  });
  it("öğrencinin işaretlediği görev silinmez", () => {
    expect(silinebilir({ status: "tamamlandi", teslimVar: false })).toBe(false);
    expect(silinebilir({ status: "kismen", teslimVar: false })).toBe(false);
    expect(silinebilir({ status: "yapilamadi", teslimVar: false })).toBe(false);
  });
  it("teslimi olan görev silinmez", () => {
    expect(silinebilir({ status: "bekliyor", teslimVar: true })).toBe(false);
    expect(silinebilir({ status: "yapilamadi", teslimVar: true })).toBe(false);
  });
});
