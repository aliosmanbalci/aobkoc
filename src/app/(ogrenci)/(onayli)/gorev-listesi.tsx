"use client";

import { CalendarCheck } from "lucide-react";
import { useEffect, useOptimistic, useState, useTransition } from "react";
import { tr } from "@/lib/i18n/tr";
import { ilerleme, type GorevDurumu, type OgrenciGorevi } from "@/lib/plan/durum";
import { kopyayiKaydet } from "@/lib/pwa/onbellek";
import { gunAdi } from "@/lib/tarih/bicim";
import { gunFarki, kilitliMi, type Tarih } from "@/lib/tarih/hafta";
import { durumDegistir } from "./eylemler";
import { GorevKarti } from "./gorev-karti";
import { NedenDiyalogu } from "./neden-diyalogu";

type Degisiklik = { id: string; status: GorevDurumu; neden: string | null };

/** "Yapılamadı"da sayılar ve süre veritabanında silinir; ekranda da hemen kaybolur. */
function uygula(liste: OgrenciGorevi[], d: Degisiklik): OgrenciGorevi[] {
  return liste.map((g) => {
    if (g.id !== d.id) return g;
    const teslim =
      d.status === "yapilamadi" && g.teslim
        ? { ...g.teslim, solved: null, correct: null, wrong: null, blank: null, minutes: null, net: null }
        : g.teslim;
    return { ...g, status: d.status, neden: d.neden, teslim };
  });
}

/**
 * Bir günün (veya "Geride kalanlar"ın) görevleri. Dokunulan durum ekranda hemen görünür, kayıt arkadan yapılır;
 * hata olursa kart eski hâline döner ve hata mesajı kartın içinde gösterilir.
 */
export function GorevListesi({
  gorevler,
  bugun,
  ilerlemeGoster = false,
  gunEtiketi = false,
  bosMetin,
}: {
  gorevler: OgrenciGorevi[];
  bugun: Tarih;
  ilerlemeGoster?: boolean;
  /** Kartın üstüne "Dün · Pazartesi" yaz */
  gunEtiketi?: boolean;
  bosMetin?: string;
}) {
  const [liste, degistir] = useOptimistic(gorevler, uygula);
  const [, baslat] = useTransition();
  const [hata, setHata] = useState<{ id: string; mesaj: string }>();
  const [nedenGorevi, setNedenGorevi] = useState<OgrenciGorevi | null>(null);

  // Sunucudan yeni veri geldi (işaretleme, teslim, fotoğraf sonrası): çevrimdışı kopya da güncellensin.
  useEffect(() => {
    kopyayiKaydet();
  }, [gorevler]);

  function kaydet(gorev: OgrenciGorevi, durum: GorevDurumu, neden?: string) {
    setHata(undefined);
    baslat(async () => {
      degistir({ id: gorev.id, status: durum, neden: durum === "yapilamadi" ? (neden ?? null) : null });
      const s = await durumDegistir(gorev.id, durum, neden);
      if (s.hata) setHata({ id: gorev.id, mesaj: s.hata });
    });
  }

  function sec(gorev: OgrenciGorevi, durum: GorevDurumu) {
    if (durum === gorev.status) return kaydet(gorev, "bekliyor");
    if (durum === "yapilamadi") return setNedenGorevi(gorev);
    kaydet(gorev, durum);
  }

  const { tamamlanan, toplam, yuzde } = ilerleme(liste);
  const acikGorevVar = liste.some((g) => !kilitliMi(g.date, bugun));

  return (
    <div className="grid gap-4">
      {ilerlemeGoster && toplam > 0 && (
        <div className="grid gap-1.5">
          <div
            role="progressbar"
            aria-label={tr.ogrenci.ilerleme.etiket}
            aria-valuemin={0}
            aria-valuemax={toplam}
            aria-valuenow={tamamlanan}
            aria-valuetext={tr.ogrenci.ilerleme.metin(tamamlanan, toplam)}
            className="h-2.5 overflow-hidden rounded-full bg-muted"
          >
            <div className="h-full rounded-full bg-green-600 transition-[width] dark:bg-green-500" style={{ width: `${yuzde}%` }} />
          </div>
          <p className="text-sm text-muted-foreground tabular-nums">{tr.ogrenci.ilerleme.metin(tamamlanan, toplam)}</p>
        </div>
      )}

      {liste.length === 0 && bosMetin ? (
        <p className="flex items-center gap-2 rounded-xl border border-dashed p-4 text-sm text-muted-foreground">
          <CalendarCheck className="size-4 shrink-0" aria-hidden />
          {bosMetin}
        </p>
      ) : (
        <ul className="grid gap-3">
          {liste.map((g) => (
            <li key={g.id}>
              <GorevKarti
                gorev={g}
                kilitli={kilitliMi(g.date, bugun)}
                ustEtiket={gunEtiketi ? `${tr.ogrenci.gunOnce(gunFarki(g.date, bugun))} · ${gunAdi(g.date)}` : undefined}
                hata={hata?.id === g.id ? hata.mesaj : undefined}
                onSec={(d) => sec(g, d)}
                onNedenDuzenle={() => setNedenGorevi(g)}
              />
            </li>
          ))}
        </ul>
      )}

      {ilerlemeGoster && acikGorevVar && <p className="text-xs text-muted-foreground">{tr.ogrenci.dugme.geriAlIpucu}</p>}

      <NedenDiyalogu
        key={nedenGorevi?.id ?? "kapali"}
        gorev={nedenGorevi}
        onKapat={() => setNedenGorevi(null)}
        onKaydet={(neden) => {
          if (nedenGorevi) kaydet(nedenGorevi, "yapilamadi", neden);
          setNedenGorevi(null);
        }}
      />
    </div>
  );
}
