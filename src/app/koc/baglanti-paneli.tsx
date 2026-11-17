"use client";

import { Check, Copy, MessageCircle } from "lucide-react";
import { useState } from "react";
import { BasariMesaji } from "@/components/form";
import { Button, buttonVariants } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { tr } from "@/lib/i18n/tr";
import { whatsappBaglantisi } from "@/lib/telefon";
import type { BaglantiBilgisi } from "./actions";

/** Üretilen bağlantıyı gösterir: kopyala ve WhatsApp'ta gönder. */
export function BaglantiPaneli({ bilgi }: { bilgi: BaglantiBilgisi }) {
  const [kopyalandi, setKopyalandi] = useState(false);
  const metinler = tr.koc.baglanti;
  const mesaj = (bilgi.tur === "davet" ? metinler.davetMesaji : metinler.yenilemeMesaji)(
    bilgi.ad,
    bilgi.baglanti,
  );

  async function kopyala() {
    try {
      await navigator.clipboard.writeText(bilgi.baglanti);
      setKopyalandi(true);
      setTimeout(() => setKopyalandi(false), 2000);
    } catch {
      // Pano izni yoksa kullanıcı kutudaki bağlantıyı elle kopyalayabilir.
    }
  }

  return (
    <div className="grid gap-3">
      <BasariMesaji>
        <strong className="block">
          {bilgi.tur === "davet" ? metinler.davetBaslik : metinler.yenilemeBaslik}
        </strong>
        {metinler.aciklama}
      </BasariMesaji>
      <Input
        readOnly
        aria-label={metinler.etiket}
        value={bilgi.baglanti}
        onFocus={(e) => e.currentTarget.select()}
        className="h-10 font-mono text-xs"
      />
      <div className="flex flex-wrap gap-2">
        <Button type="button" variant="outline" className="h-10" onClick={kopyala}>
          {kopyalandi ? <Check aria-hidden /> : <Copy aria-hidden />}
          {kopyalandi ? metinler.kopyalandi : metinler.kopyala}
        </Button>
        {bilgi.telefon && (
          <a
            href={whatsappBaglantisi(bilgi.telefon, mesaj)}
            target="_blank"
            rel="noopener noreferrer"
            className={buttonVariants({ className: "h-10" })}
          >
            <MessageCircle aria-hidden />
            {metinler.whatsapp}
          </a>
        )}
      </div>
    </div>
  );
}
