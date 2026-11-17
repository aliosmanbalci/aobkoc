import { ImageResponse } from "next/og";
import { Simge } from "@/lib/pwa/simge";

/** Tarayıcı sekmesindeki simge. */
export const size = { width: 64, height: 64 };
export const contentType = "image/png";

export default function Icon() {
  return new ImageResponse(<Simge boyut={64} />, size);
}
