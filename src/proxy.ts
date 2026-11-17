import type { NextRequest } from "next/server";
import { updateSession } from "@/lib/supabase/proxy";

export async function proxy(request: NextRequest) {
  return updateSession(request);
}

export const config = {
  matcher: [
    // Statik dosyalar, görseller, public/kutuphane (fotoğraf sıkıştırma worker betiği) ve PWA dosyaları hariç tüm yollar.
    // PWA dosyaları (service worker, bildirge, çevrimdışı sayfası, simgeler, açılış görselleri) girişsiz de açılmalı:
    // giriş sayfasına yönlenirse telefon uygulamayı kuramaz.
    "/((?!_next/static|_next/image|kutuphane/|favicon.ico|sw\\.js$|manifest\\.webmanifest$|cevrimdisi$|simgeler/|acilis/|icon$|apple-icon$|.*\\.(?:svg|png|jpg|jpeg|gif|webp|ico)$).*)",
  ],
};
