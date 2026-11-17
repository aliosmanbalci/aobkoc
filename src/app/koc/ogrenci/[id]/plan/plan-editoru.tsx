"use client";

import {
  closestCorners,
  DndContext,
  DragOverlay,
  MouseSensor,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type DragOverEvent,
  type DragStartEvent,
  type UniqueIdentifier,
} from "@dnd-kit/core";
import { arrayMove, SortableContext, useSortable, verticalListSortingStrategy } from "@dnd-kit/sortable";
import { CSS } from "@dnd-kit/utilities";
import { ChevronLeft, ChevronRight, CopyPlus, Eye, EyeOff, LoaderCircle, Plus, Send } from "lucide-react";
import Link from "next/link";
import { useEffect, useMemo, useOptimistic, useRef, useState, useTransition } from "react";
import { cn } from "cn";
import { HataMesaji } from "@/components/form";
import { HaftaDurumuRozeti } from "@/components/plan/hafta-durumu-rozeti";
import { Button, buttonVariants } from "@/components/ui/button";
import { tr } from "@/lib/i18n/tr";
import { dersEtiketi, gorevFormuOku, silinebilir, siraliGorevler, type Gorev } from "@/lib/plan/gorev";
import type { Enums } from "@/lib/supabase/database.types";
import { gunAdi, gunAy, gunKisa, haftaAraligi } from "@/lib/tarih/bicim";
import { gunEkle, haftaGunleri, haftaIcinde, parcalar, type Tarih } from "@/lib/tarih/hafta";
import {
  gecenHaftayiKopyala,
  gorevKaydet,
  gorevKopyala,
  gorevSil,
  gorevTasi,
  haftaDurumu,
  type Sonuc,
} from "./actions";
import { KopyalaDiyalogu, OnayDiyalogu, TasiDiyalogu } from "./diyaloglar";
import { GorevFormu } from "./gorev-formu";
import { GorevKarti, type KartIslemleri } from "./gorev-karti";
import { HaftaNotlari } from "./hafta-notlari";

type HaftaDurumu = Enums<"week_status">;

type Props = {
  ogrenci: { id: string; ad: string };
  basi: Tarih;
  bugun: Tarih;
  hafta: { durum: HaftaDurumu; hedefler: string } | null;
  ozelNot: string;
  gorevler: Gorev[];
  gecenHaftaGorevSayisi: number;
};

// ---------------------------------------------------------------------------
// Ekranda hemen görünen (iyimser) değişiklikler. Sunucu yanıtı gelince sayfa yenilenir.
// ---------------------------------------------------------------------------

type Eylem =
  | { tur: "ekle"; gorevler: Gorev[] }
  | { tur: "guncelle"; gorev: Gorev }
  | { tur: "sil"; id: string }
  | { tur: "tasi"; id: string; tarih: Tarih; sira: string[] };

function azalt(liste: Gorev[], e: Eylem): Gorev[] {
  switch (e.tur) {
    case "ekle":
      return [...liste, ...e.gorevler];
    case "guncelle":
      return liste.map((g) => (g.id === e.gorev.id ? e.gorev : g));
    case "sil":
      return liste.filter((g) => g.id !== e.id);
    case "tasi":
      return liste.map((g) => {
        const i = e.sira.indexOf(g.id);
        if (g.id === e.id) return { ...g, date: e.tarih, sort_order: i };
        return i >= 0 ? { ...g, sort_order: i } : g;
      });
  }
}

/** Her günün görev kimlikleri, ekrandaki sırayla. */
type Duzen = Record<Tarih, string[]>;

function duzenOlustur(gunler: Tarih[], gorevler: Gorev[]): Duzen {
  const d: Duzen = Object.fromEntries(gunler.map((g) => [g, []]));
  for (const g of siraliGorevler(gorevler)) d[g.date]?.push(g.id);
  return d;
}

function kapsayici(duzen: Duzen, id: UniqueIdentifier): Tarih | undefined {
  const s = String(id);
  if (s in duzen) return s;
  return Object.keys(duzen).find((t) => duzen[t].includes(s));
}

/** Güvenli bağlam (https) dışında da çalışan UUID v4. */
function yeniKimlik(): string {
  if (typeof crypto.randomUUID === "function") return crypto.randomUUID();
  const b = crypto.getRandomValues(new Uint8Array(16));
  b[6] = (b[6] & 0x0f) | 0x40;
  b[8] = (b[8] & 0x3f) | 0x80;
  const h = Array.from(b, (x) => x.toString(16).padStart(2, "0")).join("");
  return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
}

type Diyalog =
  | { tur: "form"; tarih: Tarih; gorev?: Gorev }
  | { tur: "tasi" | "kopyala" | "sil"; gorev: Gorev }
  | { tur: "gecenHafta" | "taslagaAl" }
  | null;

// ---------------------------------------------------------------------------
// Editör
// ---------------------------------------------------------------------------

export function PlanEditoru(p: Props) {
  const gunler = useMemo(() => haftaGunleri(p.basi), [p.basi]);
  const [gorevler, degistir] = useOptimistic(p.gorevler, azalt);
  const [durum, durumuDegistir] = useOptimistic<HaftaDurumu | null>(p.hafta?.durum ?? null);
  const [kaydediyor, baslat] = useTransition();
  const [hata, setHata] = useState<string>();
  const [diyalog, setDiyalog] = useState<Diyalog>(null);
  const kapat = () => setDiyalog(null);

  const ogrenciId = p.ogrenci.id;
  const basi = p.basi;

  /** Değişikliği ekranda hemen göster, sunucuya gönder; hata olursa ekran eski hâline döner. */
  function calistir(ekranda: () => void, islem: () => Promise<Sonuc>) {
    setHata(undefined);
    baslat(async () => {
      ekranda();
      const s = await islem();
      if (s.hata) setHata(s.hata);
    });
  }

  const sonrakiSira = (tarih: Tarih) =>
    gorevler.filter((g) => g.date === tarih).reduce((m, g) => Math.max(m, g.sort_order + 1), 0);

  function gorevKaydetIstegi(formData: FormData, mevcut?: Gorev): string | undefined {
    const { girdi, hata: sorun } = gorevFormuOku(formData);
    if (sorun !== null) return sorun;
    if (!haftaIcinde(girdi.date, basi)) return tr.plan.hatalar.gun;

    if (mevcut) {
      const gorev: Gorev = {
        ...mevcut,
        ...girdi,
        sort_order: mevcut.date === girdi.date ? mevcut.sort_order : sonrakiSira(girdi.date),
      };
      calistir(
        () => degistir({ tur: "guncelle", gorev }),
        () => gorevKaydet(ogrenciId, basi, mevcut.id, false, formData),
      );
    } else {
      const gorev: Gorev = {
        id: yeniKimlik(),
        ...girdi,
        sort_order: sonrakiSira(girdi.date),
        status: "bekliyor",
        review_status: null,
        teslimVar: false,
      };
      calistir(
        () => degistir({ tur: "ekle", gorevler: [gorev] }),
        () => gorevKaydet(ogrenciId, basi, gorev.id, true, formData),
      );
    }
    return undefined;
  }

  function tasi(id: string, tarih: Tarih, sira: string[]) {
    calistir(
      () => degistir({ tur: "tasi", id, tarih, sira }),
      () => gorevTasi(ogrenciId, basi, id, tarih, sira),
    );
  }

  function kopyala(gorev: Gorev, tarihler: Tarih[]) {
    const kopyalar = tarihler.map((tarih) => ({ id: yeniKimlik(), tarih }));
    const sira = new Map<Tarih, number>();
    const yeniler: Gorev[] = kopyalar.map((k) => {
      const s = sira.get(k.tarih) ?? sonrakiSira(k.tarih);
      sira.set(k.tarih, s + 1);
      return { ...gorev, id: k.id, date: k.tarih, sort_order: s, status: "bekliyor", review_status: null, teslimVar: false };
    });
    calistir(
      () => degistir({ tur: "ekle", gorevler: yeniler }),
      () => gorevKopyala(ogrenciId, basi, gorev.id, kopyalar),
    );
  }

  const islemler = (gorev: Gorev): KartIslemleri => ({
    duzenle: () => setDiyalog({ tur: "form", tarih: gorev.date, gorev }),
    tasi: () => setDiyalog({ tur: "tasi", gorev }),
    kopyala: () => setDiyalog({ tur: "kopyala", gorev }),
    sil: () => setDiyalog({ tur: "sil", gorev }),
  });

  const adres = (tarih?: Tarih) => `/koc/ogrenci/${ogrenciId}/plan${tarih ? `?hafta=${tarih}` : ""}`;
  const buHafta = haftaIcinde(p.bugun, basi);

  return (
    <section className="grid gap-4">
      {/* Başlık, durum ve hafta işlemleri */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="grid gap-1">
          <h1 className="text-2xl font-semibold tracking-tight">{p.ogrenci.ad}</h1>
          <p className="text-sm text-muted-foreground">{tr.plan.baslik}</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {kaydediyor && (
            <span role="status" className="inline-flex items-center gap-1 text-xs text-muted-foreground">
              <LoaderCircle className="size-3.5 animate-spin" aria-hidden />
              {tr.plan.kaydediliyor}
            </span>
          )}
          <HaftaDurumuRozeti durum={durum} />
          <Button variant="outline" className="h-10" onClick={() => setDiyalog({ tur: "gecenHafta" })}>
            <CopyPlus aria-hidden />
            {tr.plan.gecenHafta.dugme}
          </Button>
          {durum === "published" ? (
            <Button variant="outline" className="h-10" onClick={() => setDiyalog({ tur: "taslagaAl" })}>
              <EyeOff aria-hidden />
              {tr.plan.taslagaAl}
            </Button>
          ) : (
            <Button
              className="h-10"
              disabled={gorevler.length === 0}
              title={gorevler.length === 0 ? tr.plan.hatalar.bosYayin : undefined}
              onClick={() =>
                calistir(
                  () => durumuDegistir("published"),
                  () => haftaDurumu(ogrenciId, basi, "published"),
                )
              }
            >
              <Send aria-hidden />
              {tr.plan.yayinla}
            </Button>
          )}
        </div>
      </div>

      {/* Hafta seçici */}
      <nav aria-label={tr.plan.baslik} className="flex flex-wrap items-center gap-2">
        <Link href={adres(gunEkle(basi, -7))} className={buttonVariants({ variant: "outline", size: "icon-lg" })}>
          <ChevronLeft aria-hidden />
          <span className="sr-only">{tr.plan.oncekiHafta}</span>
        </Link>
        <span className="min-w-44 text-center font-medium tabular-nums">{haftaAraligi(basi)}</span>
        <Link href={adres(gunEkle(basi, 7))} className={buttonVariants({ variant: "outline", size: "icon-lg" })}>
          <ChevronRight aria-hidden />
          <span className="sr-only">{tr.plan.sonrakiHafta}</span>
        </Link>
        {!buHafta && (
          <Link href={adres()} className={buttonVariants({ variant: "ghost", size: "sm" })}>
            {tr.plan.buHafta}
          </Link>
        )}
      </nav>

      {durum === "published" ? (
        <p className="flex items-start gap-2 rounded-lg bg-green-50 p-3 text-sm text-green-800 dark:bg-green-950 dark:text-green-300">
          <Eye className="mt-0.5 size-4 shrink-0" aria-hidden />
          {tr.plan.yayinUyarisi}
        </p>
      ) : (
        <p className="flex items-start gap-2 rounded-lg bg-muted p-3 text-sm text-muted-foreground">
          <EyeOff className="mt-0.5 size-4 shrink-0" aria-hidden />
          {tr.plan.taslakBilgisi}
        </p>
      )}

      <HataMesaji>{hata}</HataMesaji>

      <HaftaNotlari ogrenciId={ogrenciId} basi={basi} hedefler={p.hafta?.hedefler ?? ""} ozelNot={p.ozelNot} />

      <Izgara
        gunler={gunler}
        bugun={p.bugun}
        gorevler={gorevler}
        islemler={islemler}
        onEkle={(tarih) => setDiyalog({ tur: "form", tarih })}
        onTasi={tasi}
      />

      {/* Pencereler */}
      <GorevFormu
        acik={diyalog?.tur === "form"}
        onKapat={kapat}
        gunler={gunler}
        tarih={diyalog?.tur === "form" ? diyalog.tarih : basi}
        gorev={diyalog?.tur === "form" ? diyalog.gorev : undefined}
        onKaydet={gorevKaydetIstegi}
      />
      <TasiDiyalogu
        acik={diyalog?.tur === "tasi"}
        onKapat={kapat}
        gunler={gunler}
        mevcut={diyalog?.tur === "tasi" ? diyalog.gorev.date : undefined}
        onSec={(tarih) => {
          if (diyalog?.tur !== "tasi") return;
          const id = diyalog.gorev.id;
          const sira = [...siraliGorevler(gorevler.filter((g) => g.date === tarih && g.id !== id)).map((g) => g.id), id];
          tasi(id, tarih, sira);
          kapat();
        }}
      />
      <KopyalaDiyalogu
        acik={diyalog?.tur === "kopyala"}
        onKapat={kapat}
        gunler={gunler}
        onKopyala={(tarihler) => {
          if (diyalog?.tur !== "kopyala") return;
          kopyala(diyalog.gorev, tarihler);
          kapat();
        }}
      />
      <OnayDiyalogu
        acik={diyalog?.tur === "sil"}
        onKapat={kapat}
        baslik={tr.plan.sil.baslik}
        aciklama={diyalog?.tur === "sil" ? `${dersEtiketi(diyalog.gorev)} – ${diyalog.gorev.description}` : undefined}
        uyari={diyalog?.tur === "sil" && !silinebilir(diyalog.gorev) ? tr.plan.hatalar.islemliSilinemez : tr.plan.sil.aciklama}
        tehlikeli
        onayMetni={tr.plan.sil.onay}
        onOnayla={
          diyalog?.tur === "sil" && silinebilir(diyalog.gorev)
            ? () => {
                const id = diyalog.gorev.id;
                calistir(
                  () => degistir({ tur: "sil", id }),
                  () => gorevSil(ogrenciId, basi, id),
                );
                kapat();
              }
            : undefined
        }
      />
      <OnayDiyalogu
        acik={diyalog?.tur === "gecenHafta"}
        onKapat={kapat}
        baslik={tr.plan.gecenHafta.baslik}
        aciklama={p.gecenHaftaGorevSayisi > 0 ? tr.plan.gecenHafta.aciklama : tr.plan.gecenHafta.bos}
        uyari={
          p.gecenHaftaGorevSayisi > 0 && gorevler.length > 0 ? tr.plan.gecenHafta.doluUyari(gorevler.length) : undefined
        }
        onayMetni={gorevler.length > 0 ? tr.plan.gecenHafta.ekle : tr.plan.gecenHafta.kopyala}
        onOnayla={
          p.gecenHaftaGorevSayisi > 0
            ? () => {
                const ekle = gorevler.length > 0;
                calistir(
                  () => {},
                  () => gecenHaftayiKopyala(ogrenciId, basi, ekle),
                );
                kapat();
              }
            : undefined
        }
      />
      <OnayDiyalogu
        acik={diyalog?.tur === "taslagaAl"}
        onKapat={kapat}
        baslik={tr.plan.taslagaAlOnay.baslik}
        aciklama={tr.plan.taslagaAlOnay.aciklama}
        onayMetni={tr.plan.taslagaAl}
        onOnayla={() => {
          calistir(
            () => durumuDegistir("draft"),
            () => haftaDurumu(ogrenciId, basi, "draft"),
          );
          kapat();
        }}
      />
    </section>
  );
}

// ---------------------------------------------------------------------------
// Izgara: bilgisayarda 7 sütun, telefonda yatay kaydırılan günler
// ---------------------------------------------------------------------------

function Izgara({
  gunler,
  bugun,
  gorevler,
  islemler,
  onEkle,
  onTasi,
}: {
  gunler: Tarih[];
  bugun: Tarih;
  gorevler: Gorev[];
  islemler: (g: Gorev) => KartIslemleri;
  onEkle: (tarih: Tarih) => void;
  onTasi: (id: string, tarih: Tarih, sira: string[]) => void;
}) {
  const kaydirici = useRef<HTMLDivElement>(null);
  const [gorunenGun, setGorunenGun] = useState<Tarih>(gunler.includes(bugun) ? bugun : gunler[0]);

  // Sürükleme: yalnızca fare (telefonda kaydırmayı bozmasın; orada "Başka güne taşı" menüsü var).
  const sensorler = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }));
  const [suruklenen, setSuruklenen] = useState<string | null>(null);
  const [gecici, setGecici] = useState<Duzen | null>(null);
  const kalici = useMemo(() => duzenOlustur(gunler, gorevler), [gunler, gorevler]);
  const duzen = gecici ?? kalici;
  const gorevHaritasi = useMemo(() => new Map(gorevler.map((g) => [g.id, g])), [gorevler]);

  // Telefonda: açılışta bugüne kaydır, görünen günü üstteki çiplerde işaretle.
  useEffect(() => {
    const k = kaydirici.current;
    if (!k) return;
    if (k.scrollWidth > k.clientWidth && gunler.includes(bugun)) {
      k.querySelector(`[data-tarih="${bugun}"]`)?.scrollIntoView({ block: "nearest", inline: "start" });
    }
    const gozlemci = new IntersectionObserver(
      (girdiler) => {
        for (const g of girdiler) {
          if (g.isIntersecting) setGorunenGun((g.target as HTMLElement).dataset.tarih ?? gunler[0]);
        }
      },
      { root: k, threshold: 0.6 },
    );
    k.querySelectorAll("[data-tarih]").forEach((el) => gozlemci.observe(el));
    return () => gozlemci.disconnect();
  }, [gunler, bugun]);

  function onDragStart(e: DragStartEvent) {
    setSuruklenen(String(e.active.id));
    setGecici(kalici);
  }

  function onDragOver({ active, over }: DragOverEvent) {
    if (!over) return;
    setGecici((d) => {
      if (!d) return d;
      const nereden = kapsayici(d, active.id);
      const nereye = kapsayici(d, over.id);
      if (!nereden || !nereye || nereden === nereye) return d;
      const hedef = d[nereye].filter((x) => x !== active.id);
      const i = hedef.indexOf(String(over.id));
      hedef.splice(i >= 0 ? i : hedef.length, 0, String(active.id));
      return { ...d, [nereden]: d[nereden].filter((x) => x !== active.id), [nereye]: hedef };
    });
  }

  function onDragEnd({ active, over }: DragEndEvent) {
    const d = gecici;
    setGecici(null);
    setSuruklenen(null);
    if (!over || !d) return;
    const id = String(active.id);
    const tarih = kapsayici(d, id);
    if (!tarih) return;
    let sira = d[tarih];
    const i = sira.indexOf(String(over.id));
    const j = sira.indexOf(id);
    if (i >= 0 && i !== j) sira = arrayMove(sira, j, i);
    const once = kalici[tarih];
    if (sira.length === once.length && sira.every((x, k) => x === once[k])) return; // değişiklik yok
    onTasi(id, tarih, sira);
  }

  const duyurular: Announcements = {
    onDragStart: ({ active }) => {
      const g = gorevHaritasi.get(String(active.id));
      return g ? tr.plan.surukle.basladi(dersEtiketi(g)) : undefined;
    },
    onDragOver: ({ over }) => {
      const t = over && gecici ? kapsayici(gecici, over.id) : undefined;
      return t ? tr.plan.surukle.uzerinde(gunAdi(t)) : undefined;
    },
    onDragEnd: ({ over }) => {
      const t = over && gecici ? kapsayici(gecici, over.id) : undefined;
      return t ? tr.plan.surukle.birakildi(gunAdi(t)) : tr.plan.surukle.iptal;
    },
    onDragCancel: () => tr.plan.surukle.iptal,
  };

  const aktif = suruklenen ? gorevHaritasi.get(suruklenen) : undefined;

  return (
    <DndContext
      sensors={sensorler}
      collisionDetection={closestCorners}
      onDragStart={onDragStart}
      onDragOver={onDragOver}
      onDragEnd={onDragEnd}
      onDragCancel={() => {
        setGecici(null);
        setSuruklenen(null);
      }}
      accessibility={{ announcements: duyurular, screenReaderInstructions: { draggable: tr.plan.surukle.talimat } }}
    >
      {/* Telefonda günler arası hızlı geçiş */}
      <div className="flex gap-1 overflow-x-auto lg:hidden" role="group" aria-label={tr.plan.gunlerArasiGecis}>
        {gunler.map((g) => (
          <button
            key={g}
            type="button"
            aria-current={g === gorunenGun ? "true" : undefined}
            onClick={() =>
              kaydirici.current
                ?.querySelector(`[data-tarih="${g}"]`)
                ?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" })
            }
            className={cn(
              "grid min-w-11 flex-1 justify-items-center rounded-lg border px-1 py-1.5 text-xs",
              g === gorunenGun ? "border-primary bg-primary text-primary-foreground" : "bg-background",
            )}
          >
            <span>{gunKisa(g)}</span>
            <span className={cn("font-semibold tabular-nums", g === bugun && g !== gorunenGun && "text-primary underline")}>
              {parcalar(g).gun}
            </span>
          </button>
        ))}
      </div>

      <div
        ref={kaydirici}
        className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-2 lg:mx-0 lg:grid lg:grid-cols-7 lg:gap-2 lg:overflow-visible lg:px-0"
      >
        {gunler.map((g) => (
          <GunSutunu
            key={g}
            tarih={g}
            bugunMu={g === bugun}
            gorevler={duzen[g].map((id) => gorevHaritasi.get(id)).filter((x): x is Gorev => !!x)}
            islemler={islemler}
            onEkle={onEkle}
          />
        ))}
      </div>

      <DragOverlay>{aktif ? <GorevKarti gorev={aktif} className="cursor-grabbing shadow-lg" /> : null}</DragOverlay>
    </DndContext>
  );
}

function GunSutunu({
  tarih,
  bugunMu,
  gorevler,
  islemler,
  onEkle,
}: {
  tarih: Tarih;
  bugunMu: boolean;
  gorevler: Gorev[];
  islemler: (g: Gorev) => KartIslemleri;
  onEkle: (tarih: Tarih) => void;
}) {
  const { setNodeRef, isOver } = useDroppable({ id: tarih });
  const baslikId = `gun-${tarih}`;

  return (
    <section
      data-tarih={tarih}
      aria-labelledby={baslikId}
      className={cn(
        "flex w-[85%] shrink-0 snap-start flex-col gap-2 rounded-xl bg-muted/50 p-2 sm:w-[calc(50%-0.375rem)] lg:w-auto lg:min-w-0",
        bugunMu && "ring-2 ring-primary/50",
      )}
    >
      <header className="flex flex-wrap items-baseline justify-between gap-x-2 px-1">
        <h2 id={baslikId} className="text-sm font-semibold">
          {gunAdi(tarih)}
        </h2>
        <span className="text-xs text-muted-foreground tabular-nums">
          {bugunMu ? `${tr.tarih.bugun} · ` : ""}
          {gunAy(tarih)}
        </span>
      </header>
      <SortableContext id={tarih} items={gorevler.map((g) => g.id)} strategy={verticalListSortingStrategy}>
        <ul
          ref={setNodeRef}
          className={cn("flex min-h-16 flex-col gap-2 rounded-lg transition-colors", isOver && "bg-primary/5")}
        >
          {gorevler.map((g) => (
            <SiralanabilirKart key={g.id} gorev={g} islemler={islemler(g)} />
          ))}
          {gorevler.length === 0 && (
            <li className="px-1 py-4 text-center text-xs text-muted-foreground">{tr.plan.gorevYok}</li>
          )}
        </ul>
      </SortableContext>
      <Button
        variant="ghost"
        className="h-9 justify-start border border-dashed border-foreground/20 bg-background/60"
        onClick={() => onEkle(tarih)}
      >
        <Plus aria-hidden />
        {tr.plan.gorevEkle}
      </Button>
    </section>
  );
}

function SiralanabilirKart({ gorev, islemler }: { gorev: Gorev; islemler: KartIslemleri }) {
  const { listeners, setNodeRef, transform, transition, isDragging } = useSortable({ id: gorev.id });
  return (
    <li
      ref={setNodeRef}
      style={{ transform: CSS.Translate.toString(transform), transition }}
      className={cn("lg:cursor-grab", isDragging && "opacity-40")}
      {...listeners}
    >
      <GorevKarti gorev={gorev} islemler={islemler} />
    </li>
  );
}
