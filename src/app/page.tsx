import { Suspense } from "react";
import {
  SupabaseDurumu,
  SupabaseDurumuYukleniyor,
} from "@/components/supabase-durum";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { tr } from "@/lib/i18n/tr";

export default function Home() {
  return (
    <main className="mx-auto flex w-full max-w-xl flex-1 flex-col justify-center gap-8 px-4 py-12">
      <div className="space-y-3">
        <h1 className="text-3xl font-semibold tracking-tight">
          {tr.anaSayfa.baslik}
        </h1>
        <p className="text-muted-foreground">{tr.anaSayfa.altBaslik}</p>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{tr.sistemDurumu.baslik}</CardTitle>
          <CardDescription>{tr.anaSayfa.yakinda}</CardDescription>
        </CardHeader>
        <CardContent className="space-y-2">
          <Suspense fallback={<SupabaseDurumuYukleniyor />}>
            <SupabaseDurumu />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}
