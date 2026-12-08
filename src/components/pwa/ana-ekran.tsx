"use client";

import { Download, Smartphone, X } from "lucide-react";
import { useState, useSyncExternalStore } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { tr } from "@/lib/i18n/tr";
import { cihazTuru, uygulamaOlarakAcik, type Cihaz } from "@/lib/pwa/ortam";
import { useYuklemeIstegi } from "./sw-kaydi";

const KAPALI_ANAHTARI = "anaEkranKartiKapali";
const sabitAbone = () => () => {};
const t = tr.pwa.anaEkran;

/** Sunucuda ve ilk çizimde null (cihaz yalnızca tarayıcıda bilinir). */
function useOrtam(): { cihaz: Cihaz; uygulama: boolean } | null {
  const anahtar = useSyncExternalStore(
    sabitAbone,
    () => `${cihazTuru()}|${uygulamaOlarakAcik() ? 1 : 0}`,
    () => null,
  );
  if (!anahtar) return null;
  const [cihaz, uygulama] = anahtar.split("|");
  return { cihaz: cihaz as Cihaz, uygulama: uygulama === "1" };
}

function kartKapaliMi(): boolean {
  try {
    return localStorage.getItem(KAPALI_ANAHTARI) === "1";
  } catch {
    return false;
  }
}

/**
 * Ana ekran kartı bu cihazda çıkabilir mi (telefon, ana ekrandan açılmamış, "Bir daha gösterme" denmemiş)?
 * Bugün ekranındaki bildirim kartı bununla iki kartın aynı anda çıkmasını önler. Yalnızca tarayıcıda.
 */
export function anaEkranKartiCikabilir(): boolean {
  const cihaz = cihazTuru();
  return (cihaz === "iphone" || cihaz === "android") && !uygulamaOlarakAcik() && !kartKapaliMi();
}

/**
 * "Ana ekrana ekle" kartı (öğrencinin Bugün ekranı ve koç paneli). Yalnızca telefonda, uygulama henüz ana ekrandan
 * açılmıyorsa ve "Bir daha gösterme" denmemişse görünür. Yönergeye üst bardaki Ayarlar menüsünden her zaman ulaşılır.
 */
export function AnaEkranKarti() {
  const ortam = useOrtam();
  const kapaliBaslangic = useSyncExternalStore(sabitAbone, kartKapaliMi, () => true);
  const [kapatildi, setKapatildi] = useState(false);
  const [pencere, setPencere] = useState(false);
  const yukle = useYuklemeIstegi();

  if (!ortam || ortam.uygulama || kapaliBaslangic || kapatildi) return null;
  if (ortam.cihaz !== "iphone" && ortam.cihaz !== "android") return null;

  function gosterme() {
    try {
      localStorage.setItem(KAPALI_ANAHTARI, "1");
    } catch {
      // Depolama kapalıysa kart yalnızca bu açılışta kapanır.
    }
    setKapatildi(true);
  }

  return (
    <section className="relative grid gap-2 rounded-xl border border-blue-200 bg-blue-50/70 p-3 pr-10 text-sm dark:border-blue-900 dark:bg-blue-950/30">
      <p className="flex items-start gap-2">
        <Smartphone className="mt-0.5 size-4 shrink-0" aria-hidden />
        {t.kart}
      </p>
      <div className="flex flex-wrap gap-2">
        {yukle ? (
          <Button size="sm" className="h-9" onClick={yukle}>
            <Download aria-hidden />
            {t.yukle}
          </Button>
        ) : (
          <Button size="sm" className="h-9" onClick={() => setPencere(true)}>
            {t.nasil}
          </Button>
        )}
        <Button size="sm" variant="ghost" className="h-9" onClick={gosterme}>
          {t.gosterme}
        </Button>
      </div>
      <Button variant="ghost" size="icon-sm" className="absolute top-1.5 right-1.5" onClick={() => setKapatildi(true)} aria-label={tr.ortak.kapat}>
        <X aria-hidden />
      </Button>
      {pencere && <AnaEkranPenceresi onKapat={() => setPencere(false)} />}
    </section>
  );
}

/** Adım adım yönerge. Kullanılan cihazın yönergesi önce gelir. */
export function AnaEkranPenceresi({ onKapat }: { onKapat: () => void }) {
  const ortam = useOrtam();
  const yukle = useYuklemeIstegi();
  const bolumler = [t.iphone, t.android, t.bilgisayar];
  const sira: Record<Cihaz, number> = { iphone: 0, android: 1, mac: 2, diger: 0 };
  const ilk = sira[ortam?.cihaz ?? "diger"];
  const sirali = [bolumler[ilk], ...bolumler.filter((_, i) => i !== ilk)];

  return (
    <Dialog open onOpenChange={(a) => !a && onKapat()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t.baslik}</DialogTitle>
          <DialogDescription>{ortam?.uygulama ? t.ekli : t.kart}</DialogDescription>
        </DialogHeader>
        {yukle && !ortam?.uygulama && (
          <Button className="h-10 justify-self-start" onClick={yukle}>
            <Download aria-hidden />
            {t.yukle}
          </Button>
        )}
        {sirali.map((b) => (
          <section key={b.baslik} className="grid gap-1.5">
            <h3 className="font-semibold">{b.baslik}</h3>
            <ol className="ml-5 list-decimal space-y-1 text-sm">
              {b.adimlar.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ol>
          </section>
        ))}
        <p className="text-xs text-muted-foreground">{t.girisNotu}</p>
      </DialogContent>
    </Dialog>
  );
}
