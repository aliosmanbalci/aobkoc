"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "cn";
import { tr } from "@/lib/i18n/tr";

/**
 * Öğrenci sayfasının sekmeleri. Her sekmenin kendi adresi vardır (geri tuşu ve paylaşılan bağlantı çalışır);
 * telefonda yana kaydırılır. Denemeler ve İstatistik Faz 2'de eklenecek.
 */
export function Sekmeler({ ogrenciId }: { ogrenciId: string }) {
  const yol = usePathname();
  const kok = `/koc/ogrenci/${ogrenciId}`;
  const s = tr.ogrenciDetay.sekmeler;
  const ogeler = [
    { href: kok, etiket: s.buHafta },
    { href: `${kok}/gecmis`, etiket: s.gecmis },
    { href: `${kok}/notlar`, etiket: s.notlar },
    { href: `${kok}/profil`, etiket: s.profil },
  ];

  return (
    <nav aria-label={s.etiket} className="-mx-4 overflow-x-auto border-b px-4 sm:mx-0 sm:px-0">
      <ul className="flex gap-1">
        {ogeler.map(({ href, etiket }) => {
          const aktif = yol === href;
          return (
            <li key={href}>
              <Link
                href={href}
                aria-current={aktif ? "page" : undefined}
                className={cn(
                  "flex h-11 items-center border-b-2 px-3 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
                  aktif ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
                )}
              >
                {etiket}
              </Link>
            </li>
          );
        })}
      </ul>
    </nav>
  );
}
