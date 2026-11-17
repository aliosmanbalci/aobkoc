"use client";

import { CircleCheck, TriangleAlert, XIcon } from "lucide-react";
import { useRouter, useSearchParams } from "next/navigation";
import { tr } from "@/lib/i18n/tr";

/**
 * "Öğrenciyi sil"den sonra panelde görünen bildirim (`/koc?silindi=1` veya `?silindi=eksik`). Adreste öğrencinin
 * adı yer almaz. Yalnızca adresten okunur; durum tutulmaz ve geçmiş elle değiştirilmez (önceki sürüm adresi
 * history.replaceState ile hemen temizliyordu ve Safari'de bildirim görünmedi). "Kapat" Next yönlendirmesiyle temizler.
 */
export function SilindiBildirimi() {
  const router = useRouter();
  const deger = useSearchParams().get("silindi");
  if (deger !== "1" && deger !== "eksik") return null;

  const eksik = deger === "eksik";
  const Simge = eksik ? TriangleAlert : CircleCheck;

  return (
    <div
      role="status"
      className={
        eksik
          ? "flex items-start gap-2 rounded-xl border border-yellow-300 bg-yellow-50 p-3 text-sm text-yellow-900 dark:border-yellow-900 dark:bg-yellow-950/40 dark:text-yellow-200"
          : "flex items-start gap-2 rounded-xl border border-green-300 bg-green-50 p-3 text-sm text-green-900 dark:border-green-900 dark:bg-green-950/40 dark:text-green-200"
      }
    >
      <Simge className="mt-px size-4 shrink-0" aria-hidden />
      <p className="flex-1">{eksik ? tr.koc.silindi.eksik : tr.koc.silindi.tamam}</p>
      <button
        type="button"
        onClick={() => router.replace("/koc", { scroll: false })}
        aria-label={tr.ortak.kapat}
        className="-m-1 rounded p-1 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <XIcon className="size-4" aria-hidden />
      </button>
    </div>
  );
}
