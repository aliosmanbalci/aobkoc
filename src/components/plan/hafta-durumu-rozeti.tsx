import { CircleCheck, CircleDashed, FilePen } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { tr } from "@/lib/i18n/tr";
import type { Enums } from "@/lib/supabase/database.types";

/** Haftanın durumu: Plan yok (gri, kesik daire), Taslak (gri, kalem), Yayında (yeşil, onay). */
export function HaftaDurumuRozeti({ durum }: { durum: Enums<"week_status"> | null }) {
  if (durum === "published") {
    return (
      <Badge className="bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300">
        <CircleCheck aria-hidden />
        {tr.plan.durum.published}
      </Badge>
    );
  }
  return (
    <Badge className="bg-muted text-muted-foreground">
      {durum === "draft" ? <FilePen aria-hidden /> : <CircleDashed aria-hidden />}
      {durum === "draft" ? tr.plan.durum.draft : tr.plan.durum.yok}
    </Badge>
  );
}
