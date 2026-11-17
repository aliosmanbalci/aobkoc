import { describe, expect, it } from "vitest";
import nextConfig from "../../next.config";

// next.config.ts'teki başlık kuralları. Canlı yanıtların gerçekten bu başlıkları taşıdığı
// scripts/davet-sayfasi-denetle.mjs ile (yerelde `next start`, sonra Vercel adresinde) denetlenir.
async function kurallar() {
  return (await nextConfig.headers!()).map((k) => ({
    source: k.source,
    basliklar: Object.fromEntries(k.headers.map((h) => [h.key.toLowerCase(), h.value])),
  }));
}

describe("güvenlik başlıkları (next.config.ts)", () => {
  it("tüm yollarda çerçeveleme, tür tahmini, izinler ve https kuralları var", async () => {
    const genel = (await kurallar()).find((k) => k.source === "/:yol*");
    expect(genel).toBeDefined();
    expect(genel!.basliklar["x-frame-options"]).toBe("DENY");
    expect(genel!.basliklar["content-security-policy"]).toContain("frame-ancestors 'none'");
    expect(genel!.basliklar["x-content-type-options"]).toBe("nosniff");
    expect(genel!.basliklar["referrer-policy"]).toBe("strict-origin-when-cross-origin");
    expect(genel!.basliklar["permissions-policy"]).toContain("microphone=()");
    expect(genel!.basliklar["permissions-policy"]).toContain("geolocation=()");
    expect(genel!.basliklar["strict-transport-security"]).toMatch(/max-age=\d+/);
  });

  it("davet ve şifre yenileme sayfaları saklanmaz ve adres bilgisi göndermez (genel kuraldan sonra gelir)", async () => {
    const liste = await kurallar();
    const i = liste.findIndex((k) => k.source === "/(davet|sifre-yenile)");
    expect(i).toBeGreaterThan(liste.findIndex((k) => k.source === "/:yol*"));
    expect(liste[i].basliklar["cache-control"]).toContain("no-store");
    expect(liste[i].basliklar["referrer-policy"]).toBe("no-referrer");
  });
});
