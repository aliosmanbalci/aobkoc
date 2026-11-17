"use client";

import { ClipboardCheck, MessageSquare, Users, type LucideIcon } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "cn";
import { yolEslesir } from "@/lib/auth/roller";
import { tr } from "@/lib/i18n/tr";

/**
 * Koç menüsü: Öğrenciler | İnceleme (N) | Yorumlar (N). Sayılar arşivdeki öğrencileri saymaz.
 * Sayılar sayfa yenilenince ve her işlemden sonra güncellenir (canlı bildirim Faz 2'de).
 */
export function KocMenu({ inceleme, yorum }: { inceleme: number; yorum: number }) {
  const yol = usePathname();
  const ogeler: { href: string; etiket: string; simge: LucideIcon; sayi?: number; aktif: boolean }[] = [
    {
      href: "/koc",
      etiket: tr.koc.menu.ogrenciler,
      simge: Users,
      aktif: yol === "/koc" || yolEslesir(yol, "/koc/ogrenci") || yolEslesir(yol, "/koc/ogrenci-ekle"),
    },
    { href: "/koc/inceleme", etiket: tr.koc.menu.inceleme, simge: ClipboardCheck, sayi: inceleme, aktif: yolEslesir(yol, "/koc/inceleme") },
    { href: "/koc/yorumlar", etiket: tr.koc.menu.yorumlar, simge: MessageSquare, sayi: yorum, aktif: yolEslesir(yol, "/koc/yorumlar") },
  ];

  return (
    <nav aria-label={tr.koc.menu.etiket} className="border-b">
      <ul className="mx-auto flex w-full max-w-screen-2xl gap-1 overflow-x-auto px-2 sm:px-4">
        {ogeler.map(({ href, etiket, simge: Simge, sayi, aktif }) => (
          <li key={href}>
            <Link
              href={href}
              aria-current={aktif ? "page" : undefined}
              className={cn(
                "flex h-11 items-center gap-1.5 border-b-2 px-3 text-sm font-medium whitespace-nowrap outline-none focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:ring-inset",
                aktif ? "border-primary text-foreground" : "border-transparent text-muted-foreground hover:text-foreground",
              )}
            >
              <Simge className="size-4" aria-hidden />
              {etiket}
              {!!sayi && (
                <span className="min-w-5 rounded-full bg-primary px-1.5 text-center text-xs leading-5 text-primary-foreground tabular-nums">
                  {sayi}
                </span>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}
