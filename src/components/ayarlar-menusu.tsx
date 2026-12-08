"use client";

import { LogOut, Monitor, Moon, Settings, Smartphone, Sun, type LucideIcon } from "lucide-react";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { BildirimPenceresi, BildirimSimgesi, useBildirimDurumu } from "@/components/bildirim/bildirim";
import { AnaEkranPenceresi } from "@/components/pwa/ana-ekran";
import { useTema } from "@/components/tema/tema";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuGroup,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { cikisYap } from "@/lib/auth/eylemler";
import { aboneligiEsitle, cikistaAboneligiBirak } from "@/lib/bildirim/tarayici";
import { tr } from "@/lib/i18n/tr";
import { kisiselOnbellegiTemizle } from "@/lib/pwa/onbellek";
import { temaGecerli, type Tema } from "@/lib/tema";

const TEMA_SIMGESI: Record<Tema, LucideIcon> = { acik: Sun, koyu: Moon, sistem: Monitor };

/**
 * Üst bardaki Ayarlar menüsü: görünüm (Açık / Koyu / Sistem), bildirimler ve "Ana ekrana ekle" yönergesi.
 * Bildirim satırı, sunucuda anahtar yoksa (bildirimler kapalı) ve KVKK onay sayfasında görünmez.
 */
export function AyarlarMenusu() {
  const [tema, temaDegistir] = useTema();
  const [yonerge, setYonerge] = useState(false);
  const [bildirim, setBildirim, bildirimYenile] = useBildirimDurumu();
  const [bildirimPenceresi, setBildirimPenceresi] = useState(false);
  const yol = usePathname();
  const bildirimGorunur = bildirim !== null && bildirim !== "anahtarYok" && yol !== "/onay";

  // Bu tarayıcıda abonelik varsa sunucudaki kayıt şimdiki kişiye ait olsun (sayfa yüklemesi başına bir kez).
  useEffect(() => {
    aboneligiEsitle();
  }, []);

  return (
    <>
      <DropdownMenu onOpenChange={(acik) => acik && bildirimYenile()}>
        <DropdownMenuTrigger render={<Button variant="ghost" size="icon-sm" />} aria-label={tr.ortak.ayarlar}>
          <Settings aria-hidden />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="w-auto min-w-56">
          <DropdownMenuGroup>
            <DropdownMenuLabel>{tr.tema.etiket}</DropdownMenuLabel>
            <DropdownMenuRadioGroup value={tema} onValueChange={(d) => temaGecerli(d) && temaDegistir(d)}>
              {(["acik", "koyu", "sistem"] as const).map((t) => {
                const Simge = TEMA_SIMGESI[t];
                return (
                  <DropdownMenuRadioItem key={t} value={t} className="min-h-9">
                    <Simge aria-hidden />
                    {tr.tema[t]}
                  </DropdownMenuRadioItem>
                );
              })}
            </DropdownMenuRadioGroup>
          </DropdownMenuGroup>
          <DropdownMenuSeparator />
          {bildirimGorunur && (
            <DropdownMenuItem className="min-h-9" onClick={() => setBildirimPenceresi(true)}>
              <BildirimSimgesi durum={bildirim} />
              {`${tr.bildirim.menu}: ${bildirim === "acik" ? tr.bildirim.menuDurum.acik : tr.bildirim.menuDurum.kapali}`}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem className="min-h-9" onClick={() => setYonerge(true)}>
            <Smartphone aria-hidden />
            {tr.pwa.anaEkran.menu}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {yonerge && <AnaEkranPenceresi onKapat={() => setYonerge(false)} />}
      {bildirimPenceresi && bildirimGorunur && (
        <BildirimPenceresi durum={bildirim} onDurum={setBildirim} onKapat={() => setBildirimPenceresi(false)} />
      )}
    </>
  );
}

/**
 * Çıkış: önce bu cihazın bildirim aboneliği (tabloda ve tarayıcıda; oturum hâlâ açıkken) ve çevrimdışı kopyalar
 * (kişisel veri) silinir, sonra oturum kapanır. Abonelik silinemezse çıkış yine yapılır.
 */
export function CikisDugmesi() {
  return (
    <form
      action={async () => {
        await cikistaAboneligiBirak();
        await kisiselOnbellegiTemizle();
        await cikisYap();
      }}
    >
      <Button type="submit" variant="ghost" size="sm">
        <LogOut aria-hidden />
        {tr.ortak.cikis}
      </Button>
    </form>
  );
}
