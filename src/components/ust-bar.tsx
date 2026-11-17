import { cn } from "cn";
import { AyarlarMenusu, CikisDugmesi } from "@/components/ayarlar-menusu";
import { tr } from "@/lib/i18n/tr";

/**
 * Uygulama adı, kullanıcının adı, Ayarlar (tema, ana ekrana ekle) ve çıkış.
 * Ana ekrandan açılınca sayfa ekranın en üstüne kadar uzanır; üstteki boşluk iPhone'un saat/çentik alanıdır.
 */
export function UstBar({ ad, genis = false }: { ad: string; genis?: boolean }) {
  return (
    <header className="border-b pt-[env(safe-area-inset-top)]">
      <div
        className={cn(
          "mx-auto flex h-14 w-full items-center justify-between gap-2 px-4",
          genis ? "max-w-screen-2xl" : "max-w-5xl",
        )}
      >
        <span className="font-semibold">{tr.uygulama.ad}</span>
        <div className="flex min-w-0 items-center gap-1">
          <span className="truncate text-sm text-muted-foreground">{ad}</span>
          <AyarlarMenusu />
          <CikisDugmesi />
        </div>
      </div>
    </header>
  );
}
