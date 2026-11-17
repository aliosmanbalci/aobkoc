import Link from "next/link";
import { Suspense } from "react";
import {
  SupabaseDurumu,
  SupabaseDurumuYukleniyor,
} from "@/components/supabase-durum";
import { buttonVariants } from "@/components/ui/button";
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
        <Link href="/giris" className={buttonVariants({ size: "lg", className: "h-10" })}>
          {tr.anaSayfa.girisYap}
        </Link>
      </div>

      <Card>
        <CardHeader>
          <CardTitle>{tr.sistemDurumu.baslik}</CardTitle>
          <CardDescription>{tr.sistemDurumu.supabase}</CardDescription>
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
