import { describe, expect, it } from "vitest";
import { AD_SINIRI, bildirimIcerigi, olayAnahtari, type BildirimOlayi } from "./icerik";

const GOREV = "0b7a6c1e-3f2d-4c5b-9a8e-1d2c3b4a5f60";

describe("bildirimIcerigi", () => {
  it("hafta yayınlandı → öğrencinin o haftası", () => {
    expect(bildirimIcerigi({ tur: "haftaYayinlandi", haftaBasi: "2026-12-07" })).toEqual({
      baslik: "YKS Koçluk",
      govde: "Yeni haftalık planın hazır",
      adres: "/hafta?hafta=2026-12-07",
      etiket: "hafta:2026-12-07",
    });
  });

  it("koç yorum yazdı → görevin günü", () => {
    expect(bildirimIcerigi({ tur: "kocYorumu", gorevId: GOREV, gun: "2026-12-08" })).toEqual({
      baslik: "YKS Koçluk",
      govde: "Koçun bir görevine yorum yazdı",
      adres: "/gun/2026-12-08",
      etiket: `yorum:${GOREV}`,
    });
  });

  it("tekrar istendi → verilen gün (kopyanın günü)", () => {
    expect(bildirimIcerigi({ tur: "tekrarIstendi", gorevId: GOREV, gun: "2026-12-10" })).toEqual({
      baslik: "YKS Koçluk",
      govde: "Bir görevin tekrar istendi",
      adres: "/gun/2026-12-10",
      etiket: `tekrar:${GOREV}`,
    });
  });

  it("öğrenci yorum yazdı → koçun inceleme ekranı, öğrencinin adıyla", () => {
    expect(bildirimIcerigi({ tur: "ogrenciYorumu", gorevId: GOREV, ogrenciAdi: "  Ayşe   Yılmaz " })).toEqual({
      baslik: "YKS Koçluk",
      govde: "Ayşe Yılmaz bir yorum yazdı",
      adres: `/koc/inceleme/${GOREV}`,
      etiket: `yorum:${GOREV}`,
    });
  });

  it("ad yoksa genel ifade, çok uzunsa kısaltılır", () => {
    expect(bildirimIcerigi({ tur: "ogrenciYorumu", gorevId: GOREV, ogrenciAdi: null }).govde).toBe(
      "Bir öğrencin bir yorum yazdı",
    );
    const uzun = "A".repeat(200);
    const govde = bildirimIcerigi({ tur: "ogrenciYorumu", gorevId: GOREV, ogrenciAdi: uzun }).govde;
    expect(govde.startsWith("A".repeat(AD_SINIRI - 1) + "…")).toBe(true);
    expect(govde).not.toContain("A".repeat(AD_SINIRI));
  });

  it("kilit ekranına kişisel ayrıntı girmez (fazladan alan verilse bile)", () => {
    const gizli = ["Hocam türevde takıldım", "Problemler 60 soru", "Hastaydım", "42 doğru", "özel not"];
    // Olaya yanlışlıkla yorum metni, açıklama, not veya sayı eklense bile çıktıya geçmemeli.
    const fazlalik = { metin: gizli[0], aciklama: gizli[1], neden: gizli[2], sayi: gizli[3], not: gizli[4] };
    const olaylar: BildirimOlayi[] = [
      { tur: "haftaYayinlandi", haftaBasi: "2026-12-07" },
      { tur: "kocYorumu", gorevId: GOREV, gun: "2026-12-08" },
      { tur: "tekrarIstendi", gorevId: GOREV, gun: "2026-12-10" },
      { tur: "ogrenciYorumu", gorevId: GOREV, ogrenciAdi: "Ayşe" },
    ];
    for (const olay of olaylar) {
      const icerik = bildirimIcerigi({ ...olay, ...fazlalik } as BildirimOlayi);
      expect(Object.keys(icerik).sort()).toEqual(["adres", "baslik", "etiket", "govde"]);
      const json = JSON.stringify(icerik);
      for (const g of gizli) expect(json).not.toContain(g);
      // Gövde rakam içermez (sayı yok).
      expect(icerik.govde).not.toMatch(/\d/);
    }
  });

  it("adresler her zaman sitenin kendi yolu", () => {
    const adresler = [
      bildirimIcerigi({ tur: "haftaYayinlandi", haftaBasi: "2026-12-07" }).adres,
      bildirimIcerigi({ tur: "kocYorumu", gorevId: GOREV, gun: "2026-12-08" }).adres,
      bildirimIcerigi({ tur: "ogrenciYorumu", gorevId: GOREV, ogrenciAdi: "x" }).adres,
    ];
    for (const a of adresler) expect(a).toMatch(/^\/[a-z]/);
  });
});

describe("olayAnahtari", () => {
  it("hafta yayını hafta başına tek", () => {
    expect(olayAnahtari.haftaYayini("h1")).toBe("hafta_yayini:h1");
  });
  it("tekrar, öğrencinin son işlem anına bağlı", () => {
    expect(olayAnahtari.tekrar("g1", "2026-12-08T10:00:00+00:00")).toBe("tekrar:g1:2026-12-08T10:00:00+00:00");
    expect(olayAnahtari.tekrar("g1", null)).toBe("tekrar:g1:-");
    expect(olayAnahtari.tekrar("g1", "a")).not.toBe(olayAnahtari.tekrar("g1", "b"));
  });
});
