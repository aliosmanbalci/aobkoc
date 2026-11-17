"use client";

import { LogOut, Monitor, Moon, Settings, Smartphone, Sun, type LucideIcon } from "lucide-react";
import { useState } from "react";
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
import { tr } from "@/lib/i18n/tr";
import { kisiselOnbellegiTemizle } from "@/lib/pwa/onbellek";
import { temaGecerli, type Tema } from "@/lib/tema";

const TEMA_SIMGESI: Record<Tema, LucideIcon> = { acik: Sun, koyu: Moon, sistem: Monitor };

/** Üst bardaki Ayarlar menüsü: görünüm (Açık / Koyu / Sistem) ve "Ana ekrana ekle" yönergesi. */
export function AyarlarMenusu() {
  const [tema, temaDegistir] = useTema();
  const [yonerge, setYonerge] = useState(false);

  return (
    <>
      <DropdownMenu>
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
          <DropdownMenuItem className="min-h-9" onClick={() => setYonerge(true)}>
            <Smartphone aria-hidden />
            {tr.pwa.anaEkran.menu}
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      {yonerge && <AnaEkranPenceresi onKapat={() => setYonerge(false)} />}
    </>
  );
}

/** Çıkış: önce bu cihazdaki çevrimdışı kopyalar (kişisel veri) silinir, sonra oturum kapanır. */
export function CikisDugmesi() {
  return (
    <form
      action={async () => {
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
