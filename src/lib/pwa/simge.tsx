/**
 * Uygulama simgesi: lacivert zemin, beyaz "YKS" ve altında onay işareti (✓). Kodla üretilir (next/og ImageResponse);
 * ileride logo gelince bu dosyanın yerine PNG'ler konabilir (src/app/icon.tsx, apple-icon.tsx, simgeler/, acilis/).
 */
import { MARKA_RENGI } from "@/lib/tema";

/**
 * `boyut` px'lik kare simge. `oran`: içeriğin karenin ne kadarını kaplayacağı (Android'in "maskable" simgesi
 * daireye kırpılabildiği için içerik küçültülür).
 */
export function Simge({ boyut, oran = 1, zemin = true }: { boyut: number; oran?: number; zemin?: boolean }) {
  const yazi = Math.round(boyut * 0.34 * oran);
  const onay = Math.round(boyut * 0.27 * oran);
  return (
    <div
      style={{
        width: boyut,
        height: boyut,
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        gap: Math.round(boyut * 0.02 * oran),
        background: zemin ? MARKA_RENGI : "transparent",
        color: "#ffffff",
      }}
    >
      {/* Görsel üreticide yalnızca ince yazı tipi var: aynı renkte kontur yazıyı kalınlaştırır. */}
      <div
        style={{
          fontSize: yazi,
          letterSpacing: yazi * 0.02,
          lineHeight: 1,
          WebkitTextStroke: `${Math.max(1, Math.round(yazi * 0.06))}px #ffffff`,
        }}
      >
        YKS
      </div>
      <svg width={onay} height={onay} viewBox="0 0 24 24" fill="none">
        <path d="M4 12.5l5 5L20 6.5" stroke="#ffffff" strokeWidth={3.6} strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    </div>
  );
}

/** iPhone açılış ekranı boyutları (dikey; CSS px ve piksel oranı). Yeni iPhone çıktığında buraya eklenir. */
export const ACILIS_EKRANLARI = [
  { g: 440, y: 956, o: 3 }, // 16 Pro Max, 17 Pro Max
  { g: 420, y: 912, o: 3 }, // Air
  { g: 402, y: 874, o: 3 }, // 16 Pro, 17, 17 Pro
  { g: 430, y: 932, o: 3 }, // 14 Pro Max, 15 Plus, 15 Pro Max, 16 Plus
  { g: 393, y: 852, o: 3 }, // 14 Pro, 15, 15 Pro, 16, 16e
  { g: 428, y: 926, o: 3 }, // 12 Pro Max, 13 Pro Max, 14 Plus
  { g: 390, y: 844, o: 3 }, // 12, 12 Pro, 13, 13 Pro, 14
  { g: 375, y: 812, o: 3 }, // X, XS, 11 Pro, 12 mini, 13 mini
  { g: 414, y: 896, o: 3 }, // XS Max, 11 Pro Max
  { g: 414, y: 896, o: 2 }, // XR, 11
  { g: 414, y: 736, o: 3 }, // 8 Plus
  { g: 375, y: 667, o: 2 }, // SE (2. ve 3. nesil), 8
] as const;

export function acilisAdi(e: { g: number; y: number; o: number }): string {
  return `${e.g * e.o}x${e.y * e.o}.png`;
}
