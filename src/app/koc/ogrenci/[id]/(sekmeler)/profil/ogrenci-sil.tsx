"use client";

import { Trash2, TriangleAlert } from "lucide-react";
import { useState, useTransition } from "react";
import { Alan, HataMesaji } from "@/components/form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { tr } from "@/lib/i18n/tr";
import { adEslesiyor } from "@/lib/koc/ad-onayi";
import { ogrenciSil } from "./actions";

const s = tr.ogrenciDetay.profil.sil;

/**
 * "Öğrenciyi sil" (KVKK). Yalnızca arşivdeki öğrenci; pencerede neyin silineceği yazar ve koç öğrencinin adını
 * yazana kadar silme düğmesi kapalıdır. Asıl denetim sunucudadır (ogrenciSil); başarıda panel açılır.
 */
export function OgrenciSil({ ogrenciId, ad, arsivde }: { ogrenciId: string; ad: string; arsivde: boolean }) {
  const [acik, setAcik] = useState(false);
  const [yazilan, setYazilan] = useState("");
  const [hata, setHata] = useState<string>();
  const [bekliyor, baslat] = useTransition();
  const eslesiyor = adEslesiyor(yazilan, ad);

  function ac(a: boolean) {
    if (bekliyor) return; // silme sürerken pencere kapanmaz
    setAcik(a);
    if (!a) {
      setYazilan("");
      setHata(undefined);
    }
  }

  function sil() {
    setHata(undefined);
    baslat(async () => {
      // Başarıda sunucu panele yönlendirir; buraya yalnızca hata döner.
      const sonuc = await ogrenciSil(ogrenciId, yazilan);
      if (sonuc?.hata) setHata(sonuc.hata);
    });
  }

  if (!arsivde) {
    return <p className="text-sm font-medium">{s.onceArsivle}</p>;
  }

  return (
    <>
      <Button type="button" variant="destructive" className="h-10 justify-self-start" onClick={() => ac(true)}>
        <Trash2 aria-hidden />
        {s.dugme}
      </Button>
      <Dialog open={acik} onOpenChange={ac}>
        <DialogContent showCloseButton={!bekliyor} className="max-h-[calc(100dvh-2rem)] overflow-y-auto sm:max-w-md">
          <DialogHeader>
            <DialogTitle>{s.pencereBaslik}</DialogTitle>
            <DialogDescription className="flex items-start gap-1.5 font-medium text-red-700 dark:text-red-400">
              <TriangleAlert className="mt-px size-4 shrink-0" aria-hidden />
              {s.geriAlinamaz}
            </DialogDescription>
          </DialogHeader>
          <div className="grid gap-1.5">
            <p className="font-medium">{s.silinecekler}</p>
            <ul className="list-disc space-y-0.5 ps-5">
              {s.liste.map((m) => (
                <li key={m}>{m}</li>
              ))}
            </ul>
            <p className="text-xs text-muted-foreground">{s.kayitNotu}</p>
          </div>
          <form
            className="grid gap-4"
            onSubmit={(e) => {
              e.preventDefault();
              if (eslesiyor && !bekliyor) sil();
            }}
          >
            <Alan
              id="silOnayAdi"
              etiket={s.adEtiketi(ad)}
              value={yazilan}
              onChange={(e) => setYazilan(e.target.value)}
              autoComplete="off"
              autoCorrect="off"
              autoCapitalize="off"
              spellCheck={false}
              disabled={bekliyor}
            />
            <HataMesaji>{hata}</HataMesaji>
            <DialogFooter>
              <DialogClose render={<Button variant="outline" className="h-10" disabled={bekliyor} />}>
                {tr.ortak.vazgec}
              </DialogClose>
              <Button type="submit" variant="destructive" className="h-10" disabled={!eslesiyor || bekliyor}>
                <Trash2 aria-hidden />
                {bekliyor ? s.siliniyor : s.onayla}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </>
  );
}
