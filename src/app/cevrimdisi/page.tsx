import { WifiOff } from "lucide-react";
import type { Metadata } from "next";
import { tr } from "@/lib/i18n/tr";
import { CevrimdisiIslemler } from "./islemler";

export const metadata: Metadata = { title: tr.pwa.cevrimdisi.baslik };

/**
 * İnternet yokken açılamayan sayfaların yerine service worker'ın gösterdiği sayfa (public/sw.js kurulurken saklar).
 * Kişisel veri içermez; giriş gerektirmez.
 */
export default function CevrimdisiSayfasi() {
  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center gap-4 px-4 py-10 text-center">
      <WifiOff className="mx-auto size-10 text-muted-foreground" aria-hidden />
      <h1 className="text-2xl font-semibold tracking-tight">{tr.pwa.cevrimdisi.baslik}</h1>
      <p className="text-muted-foreground">{tr.pwa.cevrimdisi.metin}</p>
      <CevrimdisiIslemler />
    </main>
  );
}
