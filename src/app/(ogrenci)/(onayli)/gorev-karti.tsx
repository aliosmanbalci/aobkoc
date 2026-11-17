"use client";

import { BookMarked, Camera, ChevronRight, Lock, RotateCcw, Target } from "lucide-react";
import { useRef, useState } from "react";
import { HataMesaji } from "@/components/form";
import { DurumRozeti } from "@/components/plan/durum-rozetleri";
import { INCELEME_SIMGESI, TUR_SIMGESI } from "@/components/plan/gorev-gorunumu";
import { tr } from "@/lib/i18n/tr";
import type { GorevDurumu, OgrenciGorevi } from "@/lib/plan/durum";
import { dersEtiketi } from "@/lib/plan/gorev";
import { kisaGunAy } from "@/lib/tarih/bicim";
import { ozetParcalari } from "@/lib/teslim/kurallar";
import { AyrintiPenceresi } from "./ayrinti-penceresi";
import { DurumDugmeleri } from "./durum-dugmeleri";
import { useFotografYukleme } from "./fotograf-yukleme";
import { FotografEkleDugmesi, YuklemeListesi } from "./fotograflar";
import { YorumDugmesi, YorumPenceresi } from "./yorum-penceresi";

/**
 * Öğrencinin görev kartı. Durum tek dokunuşla işaretlenir (Yapılamadı neden penceresini açar);
 * seçili duruma tekrar dokunmak görevi "Bekliyor"a döndürür. Soru, süre, not ve fotoğraf isteğe bağlı
 * "Ayrıntı ekle" penceresindedir. Fotoğraf isteyen görevde "Fotoğraf ekle" doğrudan kartta da vardır;
 * en az bir fotoğraf yüklenince "Tamamlandı" açılır. Kilitli görev salt okunurdur.
 */
export function GorevKarti({
  gorev,
  kilitli,
  ustEtiket,
  hata,
  onSec,
  onNedenDuzenle,
}: {
  gorev: OgrenciGorevi;
  kilitli: boolean;
  /** Ör. "Dün · Pazartesi" (Geride kalanlar bölümünde) */
  ustEtiket?: string;
  hata?: string;
  onSec: (durum: GorevDurumu) => void;
  onNedenDuzenle: () => void;
}) {
  const [ayrinti, setAyrinti] = useState(0); // 0: kapalı; her açılışta artar (pencere yeniden kurulur)
  const [yorumAcik, setYorumAcik] = useState(false);
  const yukleme = useFotografYukleme(gorev.id);
  const dosyaGirdisi = useRef<HTMLInputElement>(null);

  const TurSimgesi = TUR_SIMGESI[gorev.type];
  const IncelemeSimgesi = gorev.review_status ? INCELEME_SIMGESI[gorev.review_status] : null;
  const hedef = [
    gorev.target_questions != null ? tr.plan.soru(gorev.target_questions) : null,
    gorev.target_minutes != null ? tr.plan.dakika(gorev.target_minutes) : null,
  ]
    .filter(Boolean)
    .join(" · ");
  const baslikId = `gorev-${gorev.id}`;
  const fotografSayisi = gorev.teslim?.fotografSayisi ?? 0;
  const ozet = ozetParcalari(gorev.teslim);
  const fotografBekleniyor = !kilitli && gorev.photo_required && gorev.status !== "tamamlandi" && fotografSayisi === 0;
  const teslimVar = ozet.length > 0 || fotografSayisi > 0 || !!gorev.teslim?.note;

  function fotografSec() {
    dosyaGirdisi.current?.click();
  }

  return (
    <article aria-labelledby={baslikId} className="grid gap-3 rounded-xl border bg-card p-4 text-card-foreground shadow-xs">
      <div className="grid gap-1">
        {ustEtiket && <p className="text-xs font-medium text-muted-foreground">{ustEtiket}</p>}
        <h3 id={baslikId} className="leading-tight font-semibold">
          {dersEtiketi(gorev)}
        </h3>
        {gorev.topic && <p className="text-sm leading-tight font-medium text-muted-foreground">{gorev.topic}</p>}
        <p className="text-sm leading-snug whitespace-pre-line">{gorev.description}</p>
        <p className="mt-1 flex flex-wrap gap-x-3 gap-y-1 text-xs text-muted-foreground">
          <span className="inline-flex items-center gap-1">
            <TurSimgesi className="size-3.5" aria-hidden />
            {tr.secenekler.gorevTuru[gorev.type]}
          </span>
          {hedef && (
            <span className="inline-flex items-center gap-1">
              <Target className="size-3.5" aria-hidden />
              {hedef}
            </span>
          )}
          {gorev.resource && (
            <span className="inline-flex min-w-0 items-center gap-1">
              <BookMarked className="size-3.5 shrink-0" aria-hidden />
              <span className="truncate">{gorev.resource}</span>
            </span>
          )}
          {gorev.photo_required && (
            <span className="inline-flex items-center gap-1 font-medium text-foreground">
              <Camera className="size-3.5" aria-hidden />
              {tr.ogrenci.fotograf.gerekli}
            </span>
          )}
          {gorev.review_status && IncelemeSimgesi && (
            <span
              className={
                gorev.review_status === "onaylandi"
                  ? "inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 font-medium text-green-800 dark:bg-green-950 dark:text-green-300"
                  : "inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 font-medium text-amber-900 dark:bg-amber-950 dark:text-amber-200"
              }
            >
              <IncelemeSimgesi className="size-3.5" aria-hidden />
              {tr.secenekler.incelemeDurumu[gorev.review_status]}
            </span>
          )}
          {gorev.ilkTarih && (
            <span className="inline-flex items-center gap-1">
              <RotateCcw className="size-3.5" aria-hidden />
              {tr.inceleme.tekrarGorevi} · {tr.inceleme.ilkGorev(kisaGunAy(gorev.ilkTarih))}
            </span>
          )}
        </p>
      </div>

      {kilitli ? (
        <div className="grid gap-2">
          <DurumRozeti durum={gorev.status} className="justify-self-start" />
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <Lock className="mt-px size-3.5 shrink-0" aria-hidden />
            {tr.ogrenci.kilitli}
          </p>
        </div>
      ) : (
        <DurumDugmeleri secili={gorev.status} tamamlandiPasif={gorev.photo_required && fotografSayisi === 0} onSec={onSec} />
      )}

      {gorev.status === "yapilamadi" && gorev.neden && (
        <p className="text-sm">
          <span className="font-medium">{tr.ogrenci.neden.goster}</span> {gorev.neden}
          {!kilitli && (
            <>
              {" "}
              <button
                type="button"
                onClick={onNedenDuzenle}
                className="rounded font-medium text-primary underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
              >
                {tr.ogrenci.neden.duzenle}
              </button>
            </>
          )}
        </p>
      )}

      {(ozet.length > 0 || fotografSayisi > 0) && (
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm tabular-nums">
          {ozet.map((p) => (
            <span key={p}>{p}</span>
          ))}
          {fotografSayisi > 0 && (
            <span className="inline-flex items-center gap-1">
              <Camera className="size-4" aria-hidden />
              <span className="sr-only">{tr.ogrenci.fotograf.sayi(fotografSayisi)}</span>
              <span aria-hidden>{fotografSayisi}</span>
            </span>
          )}
        </p>
      )}
      {gorev.teslim?.note && (
        <p className="line-clamp-2 text-sm text-muted-foreground">
          <span className="font-medium text-foreground">{tr.ogrenci.teslim.notGoster}</span> {gorev.teslim.note}
        </p>
      )}

      {fotografBekleniyor && (
        <div className="grid gap-2">
          <p className="flex items-start gap-1.5 text-xs text-muted-foreground">
            <Camera className="mt-px size-3.5 shrink-0" aria-hidden />
            {tr.ogrenci.fotograf.once}
          </p>
          <FotografEkleDugmesi onSec={fotografSec} disabled={yukleme.devamEdiyor} className="h-11 justify-self-start" />
        </div>
      )}
      {!ayrinti && <YuklemeListesi yukleme={yukleme} />}

      {(!kilitli || teslimVar) && (
        <button
          type="button"
          onClick={() => setAyrinti((n) => n + 1)}
          className="-mx-1 flex min-h-10 items-center justify-between gap-2 rounded-lg px-1 text-left text-sm outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <span>
            <span className="font-medium text-primary">{teslimVar ? tr.ogrenci.teslim.ayrintilar : tr.ogrenci.teslim.ayrintiEkle}</span>
            {!kilitli && !teslimVar && <span className="text-muted-foreground"> · {tr.ogrenci.teslim.ayrintiIpucu}</span>}
          </span>
          <ChevronRight className="size-4 shrink-0 text-muted-foreground" aria-hidden />
        </button>
      )}

      <YorumDugmesi sayi={gorev.yorumSayisi} yeni={gorev.okunmamisYorum} onAc={() => setYorumAcik(true)} />

      <HataMesaji>{hata}</HataMesaji>

      {!kilitli && (
        <input
          ref={dosyaGirdisi}
          type="file"
          accept="image/*"
          multiple
          hidden
          onChange={(e) => {
            const dosyalar = Array.from(e.target.files ?? []);
            e.target.value = "";
            if (dosyalar.length) yukleme.ekle(dosyalar, fotografSayisi);
          }}
        />
      )}

      {ayrinti > 0 && (
        <AyrintiPenceresi
          key={ayrinti}
          gorev={gorev}
          kilitli={kilitli}
          yukleme={yukleme}
          onFotografSec={fotografSec}
          onYorumlar={() => {
            setAyrinti(0);
            setYorumAcik(true);
          }}
          onKapat={() => setAyrinti(0)}
        />
      )}
      {yorumAcik && (
        <YorumPenceresi
          gorevId={gorev.id}
          aciklama={`${dersEtiketi(gorev)} – ${gorev.description}`}
          onKapat={() => setYorumAcik(false)}
        />
      )}
    </article>
  );
}
