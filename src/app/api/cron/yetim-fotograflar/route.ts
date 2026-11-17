import { timingSafeEqual } from "node:crypto";
import { yetimFotograflariSil } from "@/lib/teslim/yetim-temizlik";

/**
 * Günlük yetim fotoğraf temizliği (Vercel Cron, vercel.json).
 * Vercel, CRON_SECRET tanımlıysa çağrıya "Authorization: Bearer <CRON_SECRET>" ekler.
 * Anahtar tanımlı değilse veya tutmuyorsa hiçbir şey yapılmaz. Bu adres proxy dışındadır (oturum gerekmez).
 */
export async function GET(request: Request) {
  const gizli = process.env.CRON_SECRET;
  if (!gizli) {
    console.error("Yetim fotoğraf temizliği: CRON_SECRET tanımlı değil.");
    return yanit({ hata: "yapilandirilmamis" }, 500);
  }
  if (!anahtarTutuyor(request.headers.get("authorization"), `Bearer ${gizli}`)) {
    return yanit({ hata: "yetkisiz" }, 401);
  }

  try {
    const sonuc = await yetimFotograflariSil();
    console.log(`Yetim fotoğraf temizliği: ${sonuc.bulunan} bulundu, ${sonuc.silinen} silindi.`);
    return yanit(sonuc, 200);
  } catch (hata) {
    console.error("Yetim fotoğraf temizliği başarısız:", hata);
    return yanit({ hata: "basarisiz" }, 500);
  }
}

function anahtarTutuyor(gelen: string | null, beklenen: string): boolean {
  if (!gelen) return false;
  const a = Buffer.from(gelen);
  const b = Buffer.from(beklenen);
  return a.length === b.length && timingSafeEqual(a, b);
}

function yanit(govde: object, durum: number) {
  return Response.json(govde, { status: durum, headers: { "Cache-Control": "no-store" } });
}
