import type { Metadata } from "next";
import { tr } from "@/lib/i18n/tr";

export const metadata: Metadata = { title: tr.bugun.baslik };

/** Yer tutucu: görevler 5. adımda gelecek. */
export default function BugunSayfasi() {
  return (
    <section className="grid gap-2">
      <h1 className="text-2xl font-semibold tracking-tight">{tr.bugun.baslik}</h1>
      <p className="text-muted-foreground">{tr.bugun.yakinda}</p>
    </section>
  );
}
