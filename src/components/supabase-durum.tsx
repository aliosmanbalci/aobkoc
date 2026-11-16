import { CircleCheck, CircleDashed, CircleX } from "lucide-react";
import { connection } from "next/server";
import { Badge } from "@/components/ui/badge";
import { tr } from "@/lib/i18n/tr";
import { checkSupabase, type SupabaseDurum } from "@/lib/supabase/health";

const gorunum: Record<
  SupabaseDurum,
  { etiket: string; ipucu?: string; Simge: typeof CircleCheck; renk: string }
> = {
  bagli: {
    etiket: tr.sistemDurumu.bagli,
    Simge: CircleCheck,
    renk: "bg-green-100 text-green-800 dark:bg-green-950 dark:text-green-300",
  },
  yapilandirilmadi: {
    etiket: tr.sistemDurumu.yapilandirilmadi,
    ipucu: tr.sistemDurumu.yapilandirmaIpucu,
    Simge: CircleDashed,
    renk: "bg-muted text-muted-foreground",
  },
  hata: {
    etiket: tr.sistemDurumu.hata,
    ipucu: tr.sistemDurumu.hataIpucu,
    Simge: CircleX,
    renk: "bg-red-100 text-red-800 dark:bg-red-950 dark:text-red-300",
  },
};

function DurumSatiri({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4">
      <span className="text-sm">{tr.sistemDurumu.supabase}</span>
      {children}
    </div>
  );
}

/** Supabase bağlantısını her istekte kontrol eder. <Suspense> içinde kullanılmalıdır. */
export async function SupabaseDurumu() {
  await connection();
  const { etiket, ipucu, Simge, renk } = gorunum[await checkSupabase()];
  return (
    <>
      <DurumSatiri>
        <Badge className={renk}>
          <Simge aria-hidden />
          {etiket}
        </Badge>
      </DurumSatiri>
      {ipucu && <p className="text-sm text-muted-foreground">{ipucu}</p>}
    </>
  );
}

export function SupabaseDurumuYukleniyor() {
  return (
    <DurumSatiri>
      <Badge variant="outline">{tr.sistemDurumu.kontrolEdiliyor}</Badge>
    </DurumSatiri>
  );
}
