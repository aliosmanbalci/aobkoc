import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sil = vi.fn();
vi.mock("@/lib/teslim/yetim-temizlik", () => ({ yetimFotograflariSil: () => sil() }));

const { GET } = await import("./route");

function istek(authorization?: string) {
  return new Request("http://localhost/api/cron/yetim-fotograflar", {
    headers: authorization ? { authorization } : {},
  });
}

describe("günlük yetim fotoğraf temizliği adresi", () => {
  beforeEach(() => {
    sil.mockReset();
    vi.spyOn(console, "log").mockImplementation(() => {});
    vi.spyOn(console, "error").mockImplementation(() => {});
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it("CRON_SECRET tanımlı değilse hiçbir şey silmez (500)", async () => {
    vi.stubEnv("CRON_SECRET", "");
    const yanit = await GET(istek("Bearer "));
    expect(yanit.status).toBe(500);
    expect(sil).not.toHaveBeenCalled();
  });

  it("anahtarsız veya yanlış anahtarlı çağrı reddedilir (401)", async () => {
    vi.stubEnv("CRON_SECRET", "dogru-anahtar");
    for (const baslik of [undefined, "Bearer yanlis", "dogru-anahtar", "Bearer dogru-anahtar2"]) {
      const yanit = await GET(istek(baslik));
      expect(yanit.status).toBe(401);
    }
    expect(sil).not.toHaveBeenCalled();
  });

  it("doğru anahtarla temizler ve sayıları döner; yanıt saklanmaz", async () => {
    vi.stubEnv("CRON_SECRET", "dogru-anahtar");
    sil.mockResolvedValue({ bulunan: 3, silinen: 3 });
    const yanit = await GET(istek("Bearer dogru-anahtar"));
    expect(yanit.status).toBe(200);
    expect(await yanit.json()).toEqual({ bulunan: 3, silinen: 3 });
    expect(yanit.headers.get("cache-control")).toBe("no-store");
    expect(sil).toHaveBeenCalledOnce();
  });

  it("temizlik hata verirse 500 döner, ayrıntı yanıta yazılmaz", async () => {
    vi.stubEnv("CRON_SECRET", "dogru-anahtar");
    sil.mockRejectedValue(new Error("gizli ayrıntı"));
    const yanit = await GET(istek("Bearer dogru-anahtar"));
    expect(yanit.status).toBe(500);
    expect(JSON.stringify(await yanit.json())).not.toContain("gizli ayrıntı");
  });
});
