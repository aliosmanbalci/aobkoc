"use client";

import { useEffect, useState } from "react";
import { Button, buttonVariants } from "@/components/ui/button";
import { tr } from "@/lib/i18n/tr";

/**
 * "Tekrar dene" ve (öğrencinin kayıtlı bir Bugün ekranı varsa) ona bağlantı. Bağlantı gelince sayfa
 * kendiliğinden yeniden yüklenir; service worker o zaman istenen asıl sayfayı internetten getirir.
 */
export function CevrimdisiIslemler() {
  const [bugunVar, setBugunVar] = useState(false);

  useEffect(() => {
    const yenile = () => location.reload();
    window.addEventListener("online", yenile);
    if (typeof caches !== "undefined") {
      caches
        .match("/bugun")
        .then((k) => setBugunVar(!!k))
        .catch(() => {});
    }
    return () => window.removeEventListener("online", yenile);
  }, []);

  return (
    <div className="grid justify-center gap-2">
      <Button className="h-10" onClick={() => location.reload()}>
        {tr.pwa.cevrimdisi.tekrarDene}
      </Button>
      {/* Düz <a>: Next'in istemci geçişi değil, service worker'ın yanıtladığı tam sayfa açılışı gerekir. */}
      {bugunVar && (
        <a href="/bugun" className={buttonVariants({ variant: "outline", className: "h-10" })}>
          {tr.pwa.cevrimdisi.sonBugun}
        </a>
      )}
    </div>
  );
}
