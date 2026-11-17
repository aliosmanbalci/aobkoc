"use client";

import { RefreshCw } from "lucide-react";
import { HataMesaji } from "@/components/form";
import { useFormEylemi } from "@/components/form-eylemi";
import { Button } from "@/components/ui/button";
import { tr } from "@/lib/i18n/tr";
import { yeniBaglantiUret, type BaglantiDurumu } from "./actions";
import { BaglantiPaneli } from "./baglanti-paneli";

/** Öğrenci satırındaki "Yeni bağlantı üret" düğmesi ve üretilen bağlantı. */
export function YeniBaglanti({ ogrenciId }: { ogrenciId: string }) {
  const [durum, onSubmit, bekliyor] = useFormEylemi<BaglantiDurumu>(
    yeniBaglantiUret.bind(null, ogrenciId),
    {},
  );

  return (
    <div className="grid gap-3">
      <form onSubmit={onSubmit}>
        <Button type="submit" variant="outline" size="sm" disabled={bekliyor}>
          <RefreshCw aria-hidden />
          {bekliyor ? tr.koc.baglantiUretiliyor : tr.koc.yeniBaglanti}
        </Button>
      </form>
      <HataMesaji>{durum.hata}</HataMesaji>
      {durum.baglanti && <BaglantiPaneli bilgi={durum.baglanti} />}
    </div>
  );
}
