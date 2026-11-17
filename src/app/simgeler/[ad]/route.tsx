import { ImageResponse } from "next/og";
import { Simge } from "@/lib/pwa/simge";

/**
 * Manifest simgeleri (src/app/manifest.ts): /simgeler/192.png, /simgeler/512.png ve Android'in daireye
 * kırpabildiği /simgeler/maskable-512.png (içerik küçültülmüş). Derlemede bir kez üretilir.
 */
const SIMGELER: Record<string, { boyut: number; oran: number }> = {
  "192.png": { boyut: 192, oran: 1 },
  "512.png": { boyut: 512, oran: 1 },
  "maskable-512.png": { boyut: 512, oran: 0.72 },
};

export function generateStaticParams() {
  return Object.keys(SIMGELER).map((ad) => ({ ad }));
}

export async function GET(_istek: Request, { params }: RouteContext<"/simgeler/[ad]">) {
  const s = SIMGELER[(await params).ad];
  if (!s) return new Response(null, { status: 404 });
  return new ImageResponse(<Simge boyut={s.boyut} oran={s.oran} />, { width: s.boyut, height: s.boyut });
}
