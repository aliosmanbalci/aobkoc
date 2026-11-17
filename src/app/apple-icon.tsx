import { ImageResponse } from "next/og";
import { Simge } from "@/lib/pwa/simge";

/** iPhone ana ekran simgesi (apple-touch-icon). Köşeleri iPhone kendisi yuvarlar; saydamlık olmamalı. */
export const size = { width: 180, height: 180 };
export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(<Simge boyut={180} />, size);
}
