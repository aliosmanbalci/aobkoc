"use client";

import { Bell, BellOff, BellRing, LoaderCircle, X } from "lucide-react";
import { useCallback, useEffect, useState, useSyncExternalStore } from "react";
import { AnaEkranPenceresi, anaEkranKartiCikabilir } from "@/components/pwa/ana-ekran";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { bildirimDurumu, bildirimleriAc, bildirimleriKapat, type BildirimDurumu } from "@/lib/bildirim/tarayici";
import { tr } from "@/lib/i18n/tr";

const t = tr.bildirim;
const KART_KAPALI_ANAHTARI = "bildirimKartiKapali";
const sabitAbone = () => () => {};

/**
 * Bu cihazdaki bildirim durumu. İlk çizimde ve sunucuda null (yalnızca tarayıcıda bilinir).
 * Uygulamaya dönünce yeniden okunur (izin cihaz ayarlarından değiştirilmiş olabilir).
 */
export function useBildirimDurumu(): [BildirimDurumu | null, (d: BildirimDurumu) => void, () => void] {
  const [durum, setDurum] = useState<BildirimDurumu | null>(null);
  const yenile = useCallback(() => {
    bildirimDurumu()
      .then(setDurum)
      .catch(() => setDurum("desteklenmiyor"));
  }, []);
  useEffect(() => {
    yenile();
    const gorunur = () => document.visibilityState === "visible" && yenile();
    document.addEventListener("visibilitychange", gorunur);
    return () => document.removeEventListener("visibilitychange", gorunur);
  }, [yenile]);
  return [durum, setDurum, yenile];
}

/** Ayarlar menüsündeki satırın simgesi (renk tek başına anlam taşımasın diye metinle birlikte). */
export function BildirimSimgesi({ durum }: { durum: BildirimDurumu }) {
  return durum === "acik" ? <BellRing aria-hidden /> : <BellOff aria-hidden />;
}

/** Ayarlar → Bildirimler penceresi: durumu açıklar; izin penceresi yalnızca "Bildirimleri aç"a dokununca açılır. */
export function BildirimPenceresi({
  durum,
  onDurum,
  onKapat,
}: {
  durum: BildirimDurumu;
  onDurum: (d: BildirimDurumu) => void;
  onKapat: () => void;
}) {
  const [isleniyor, setIsleniyor] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const [anaEkran, setAnaEkran] = useState(false);

  async function degistir(ac: boolean) {
    setIsleniyor(true);
    setHata(null);
    try {
      onDurum(ac ? await bildirimleriAc() : await bildirimleriKapat());
    } catch (e) {
      console.error(`[bildirim] ${ac ? "açılamadı" : "kapatılamadı"}`, e);
      setHata(ac ? t.hata : tr.ortak.beklenmeyenHata);
    } finally {
      setIsleniyor(false);
    }
  }

  if (anaEkran) return <AnaEkranPenceresi onKapat={onKapat} />;

  return (
    <Dialog open onOpenChange={(a) => !a && onKapat()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t.baslik}</DialogTitle>
          <DialogDescription>{t.aciklama}</DialogDescription>
        </DialogHeader>

        <p className="flex items-start gap-2 text-sm font-medium" role="status">
          {durum === "acik" ? (
            <BellRing className="mt-0.5 size-4 shrink-0 text-green-700 dark:text-green-400" aria-hidden />
          ) : (
            <BellOff className="mt-0.5 size-4 shrink-0 text-muted-foreground" aria-hidden />
          )}
          {durum === "anahtarYok" ? t.durum.desteklenmiyor : t.durum[durum]}
        </p>

        {durum === "reddedildi" && (
          <div className="grid gap-2 text-sm">
            <ul className="ml-5 list-disc space-y-1">
              {t.reddedildiAdimlar.map((a) => (
                <li key={a}>{a}</li>
              ))}
            </ul>
            <p className="text-muted-foreground">{t.reddedildiSonra}</p>
          </div>
        )}

        {hata && (
          <p className="text-sm text-red-700 dark:text-red-400" role="alert">
            {hata}
          </p>
        )}

        <div className="flex flex-wrap gap-2">
          {durum === "kapali" && (
            <Button className="h-10" disabled={isleniyor} onClick={() => degistir(true)}>
              {isleniyor ? <LoaderCircle className="animate-spin" aria-hidden /> : <Bell aria-hidden />}
              {isleniyor ? t.isleniyor : t.ac}
            </Button>
          )}
          {durum === "acik" && (
            <Button variant="outline" className="h-10" disabled={isleniyor} onClick={() => degistir(false)}>
              {isleniyor ? <LoaderCircle className="animate-spin" aria-hidden /> : <BellOff aria-hidden />}
              {isleniyor ? t.isleniyor : t.kapat}
            </Button>
          )}
          {durum === "anaEkran" && (
            <Button className="h-10" onClick={() => setAnaEkran(true)}>
              {t.anaEkranNasil}
            </Button>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

function kartKapaliMi(): boolean {
  try {
    return localStorage.getItem(KART_KAPALI_ANAHTARI) === "1";
  } catch {
    return false;
  }
}

/**
 * Öğrencinin Bugün ekranındaki "Bildirimleri aç" kartı. Yalnızca bu cihaz bildirimi destekliyorsa, bildirim
 * kapalıysa (izin reddedilmemişse) ve ana ekran kartı çıkmıyorsa görünür. Kapatılınca bir daha gösterilmez.
 */
export function BildirimKarti() {
  const [durum, setDurum] = useBildirimDurumu();
  const kapaliBaslangic = useSyncExternalStore(sabitAbone, () => kartKapaliMi() || anaEkranKartiCikabilir(), () => true);
  const [kapatildi, setKapatildi] = useState(false);
  const [isleniyor, setIsleniyor] = useState(false);
  const [hata, setHata] = useState(false);

  if (durum !== "kapali" || kapaliBaslangic || kapatildi) return null;

  function gosterme() {
    try {
      localStorage.setItem(KART_KAPALI_ANAHTARI, "1");
    } catch {
      // Depolama kapalıysa kart yalnızca bu açılışta kapanır.
    }
    setKapatildi(true);
  }

  async function ac() {
    setIsleniyor(true);
    setHata(false);
    try {
      const yeni = await bildirimleriAc();
      setDurum(yeni);
      // Açıldıysa veya reddedildiyse kart bir daha çıkmaz (reddedilen izin Ayarlar'dan anlatılır).
      if (yeni === "acik" || yeni === "reddedildi") gosterme();
    } catch (e) {
      console.error("[bildirim] açılamadı", e);
      setHata(true);
    } finally {
      setIsleniyor(false);
    }
  }

  return (
    <section className="relative grid gap-2 rounded-xl border border-blue-200 bg-blue-50/70 p-3 pr-10 text-sm dark:border-blue-900 dark:bg-blue-950/30">
      <p className="flex items-start gap-2">
        <Bell className="mt-0.5 size-4 shrink-0" aria-hidden />
        {t.kart.metin}
      </p>
      {hata && (
        <p className="text-red-700 dark:text-red-400" role="alert">
          {t.hata}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <Button size="sm" className="h-9" disabled={isleniyor} onClick={ac}>
          {isleniyor ? <LoaderCircle className="animate-spin" aria-hidden /> : <Bell aria-hidden />}
          {isleniyor ? t.isleniyor : t.kart.ac}
        </Button>
        <Button size="sm" variant="ghost" className="h-9" onClick={gosterme}>
          {t.kart.gosterme}
        </Button>
      </div>
      <Button variant="ghost" size="icon-sm" className="absolute top-1.5 right-1.5" onClick={gosterme} aria-label={tr.ortak.kapat}>
        <X aria-hidden />
      </Button>
    </section>
  );
}
