import { ImageResponse } from "next/og";
import { ACILIS_EKRANLARI, acilisAdi, Simge } from "@/lib/pwa/simge";
import { MARKA_RENGI } from "@/lib/tema";

/**
 * iPhone açılış ekranı (apple-touch-startup-image): lacivert zemin, ortada simge. iPhone manifest'teki rengi
 * kullanmadığı için her ekran boyutuna ayrı görsel gerekir (src/app/layout.tsx → appleWebApp.startupImage).
 * Derlemede bir kez üretilir.
 */
export function generateStaticParams() {
  return ACILIS_EKRANLARI.map((e) => ({ ad: acilisAdi(e) }));
}

export async function GET(_istek: Request, { params }: RouteContext<"/acilis/[ad]">) {
  const ad = (await params).ad;
  const e = ACILIS_EKRANLARI.find((x) => acilisAdi(x) === ad);
  if (!e) return new Response(null, { status: 404 });
  const genislik = e.g * e.o;
  const yukseklik = e.y * e.o;
  const simge = Math.round(genislik * 0.3);
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: MARKA_RENGI }}>
        <Simge boyut={simge} />
      </div>
    ),
    { width: genislik, height: yukseklik },
  );
}
