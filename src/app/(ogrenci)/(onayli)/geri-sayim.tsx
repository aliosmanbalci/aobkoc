import { PartyPopper } from "lucide-react";
import { tr } from "@/lib/i18n/tr";
import { geriSayim } from "@/lib/tarih/geri-sayim";
import type { Tarih } from "@/lib/tarih/hafta";

/** "Bugün" başlığının sağındaki YKS geri sayımı. Sınav tarihi yoksa veya sınav geçtiyse hiçbir şey göstermez. */
export function YksGeriSayimi({ sinav, bugun }: { sinav: Tarih | null; bugun: Tarih }) {
  const g = geriSayim(sinav, bugun);
  if (!g) return null;
  const t = tr.ogrenci.geriSayim;
  const kutu = "shrink-0 rounded-xl border bg-card px-3 py-1.5 text-center text-card-foreground";

  if (g.tur === "gun") {
    return (
      <div className={kutu} role="note" aria-label={t.etiket(g.gun)}>
        <p className="text-xs font-medium text-muted-foreground" aria-hidden>
          {t.yksye}
        </p>
        <p className="text-2xl leading-tight font-bold tabular-nums" aria-hidden>
          {g.gun}
        </p>
        <p className="text-xs text-muted-foreground" aria-hidden>
          {t.gun}
        </p>
      </div>
    );
  }
  return (
    <div className={`${kutu} grid max-w-36 justify-items-center gap-0.5 py-2`} role="note">
      {g.tur === "sinav" && <PartyPopper className="size-5 text-amber-600 dark:text-amber-400" aria-hidden />}
      <p className="text-sm leading-tight font-semibold">{g.tur === "yarin" ? t.yarin : t.sinavZamani}</p>
      <p className="text-xs text-muted-foreground">{t.basarilar}</p>
    </div>
  );
}
