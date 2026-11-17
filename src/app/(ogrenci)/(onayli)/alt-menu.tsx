"use client";

import { CalendarCheck, CalendarDays, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "cn";
import { yolEslesir } from "@/lib/auth/roller";
import { tr } from "@/lib/i18n/tr";

const OGELER: { href: string; etiket: string; simge: LucideIcon; yollar: string[] }[] = [
  { href: "/bugun", etiket: tr.ogrenci.menu.bugun, simge: CalendarCheck, yollar: ["/bugun"] },
  // Tek gün ekranına Hafta'dan gelinir.
  { href: "/hafta", etiket: tr.ogrenci.menu.hafta, simge: CalendarDays, yollar: ["/hafta", "/gun"] },
];

/** Telefonda başparmakla ulaşılan alt menü: Bugün | Hafta. */
export function AltMenu() {
  const yol = usePathname();
  return (
    <nav
      aria-label={tr.ogrenci.menu.etiket}
      className="fixed inset-x-0 bottom-0 z-40 border-t bg-background/95 pb-[env(safe-area-inset-bottom)] backdrop-blur supports-backdrop-filter:bg-background/80"
    >
      <ul className="mx-auto grid max-w-xl grid-cols-2">
        {OGELER.map(({ href, etiket, simge: Simge, yollar }) => {
          const aktif = yollar.some((y) => yolEslesir(yol, y));
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={aktif ? "page" : undefined}
                className={cn(
                  "flex h-16 flex-col items-center justify-center gap-1 text-xs font-medium outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
                  aktif ? "text-foreground" : "text-muted-foreground hover:text-foreground",
                )}
              >
                <Simge className={cn("size-6", aktif && "stroke-[2.5]")} aria-hidden />
                <span className={cn(aktif && "font-semibold")}>{etiket}</span>
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
