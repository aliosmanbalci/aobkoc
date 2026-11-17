"use client";

import { Check, CheckCheck, LoaderCircle, Send, Trash2 } from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import { cn } from "cn";
import { HataMesaji } from "@/components/form";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { tr } from "@/lib/i18n/tr";
import { anMetni } from "@/lib/tarih/bicim";
import { yorumlariAc, yorumSil, yorumYaz } from "@/lib/yorum/eylemler";
import { YORUM_SINIRI, yorumOku, yorumSilinebilir, type Yorum } from "@/lib/yorum/yorum";

const t = tr.yorum;

/**
 * Görev altındaki yazışma (koç ve öğrenci ortak). Ekrana gelince yorumları okur ve karşı tarafın
 * yorumlarını okundu işaretler. Kendi yorumunda karşı taraf okuduysa "Okundu" yazar.
 * Düzenleme yoktur; yazan, yorumunu karşı taraf okumadan silebilir.
 */
export function YorumBolumu({ gorevId, rol }: { gorevId: string; rol: "coach" | "student" }) {
  const [yorumlar, setYorumlar] = useState<Yorum[] | null>(null);
  const [metin, setMetin] = useState("");
  const [hata, setHata] = useState<string>();
  const [silinecek, setSilinecek] = useState<string | null>(null);
  const [bekliyor, baslat] = useTransition();
  const alanId = `yorum-${gorevId}`;

  useEffect(() => {
    let iptal = false;
    yorumlariAc(gorevId).then(
      (s) => {
        if (iptal) return;
        if (s.yorumlar) setYorumlar(s.yorumlar);
        if (s.hata) setHata(s.hata);
      },
      () => !iptal && setHata(tr.ortak.beklenmeyenHata),
    );
    return () => {
      iptal = true;
    };
  }, [gorevId]);

  function gonder(e: React.FormEvent) {
    e.preventDefault();
    setHata(undefined);
    const okunan = yorumOku(metin);
    if ("hata" in okunan) return setHata(okunan.hata);
    baslat(async () => {
      const s = await yorumYaz(gorevId, okunan.metin);
      if (s.yorumlar) setYorumlar(s.yorumlar);
      if (s.hata) setHata(s.hata);
      else setMetin("");
    });
  }

  function sil(id: string) {
    setHata(undefined);
    baslat(async () => {
      const s = await yorumSil(gorevId, id);
      if (s.yorumlar) setYorumlar(s.yorumlar);
      if (s.hata) setHata(s.hata);
      setSilinecek(null);
    });
  }

  return (
    <section aria-label={t.baslik} className="grid gap-3">
      {yorumlar === null && !hata ? (
        <p className="flex items-center gap-2 text-sm text-muted-foreground">
          <LoaderCircle className="size-4 animate-spin" aria-hidden />
          {t.yukleniyor}
        </p>
      ) : yorumlar?.length === 0 ? (
        <p className="text-sm text-muted-foreground">{t.bos}</p>
      ) : (
        <ol className="grid gap-2" aria-live="polite">
          {yorumlar?.map((y) => (
            <li key={y.id} className={cn("flex", y.benim ? "justify-end" : "justify-start")}>
              <div
                className={cn(
                  "grid max-w-[85%] gap-1 rounded-2xl px-3 py-2 text-sm",
                  y.benim ? "rounded-br-sm bg-primary text-primary-foreground" : "rounded-bl-sm bg-muted",
                )}
              >
                <p className={cn("text-xs font-medium", y.benim ? "text-primary-foreground/80" : "text-muted-foreground")}>
                  {y.benim ? t.sen : y.yazar}
                </p>
                <p className="break-words whitespace-pre-line">{y.metin}</p>
                <p
                  className={cn(
                    "flex flex-wrap items-center justify-end gap-x-2 text-[11px]",
                    y.benim ? "text-primary-foreground/80" : "text-muted-foreground",
                  )}
                >
                  <time dateTime={y.zaman}>{anMetni(y.zaman)}</time>
                  {y.benim && (
                    <span className="inline-flex items-center gap-0.5">
                      {y.okundu ? <CheckCheck className="size-3.5" aria-hidden /> : <Check className="size-3.5" aria-hidden />}
                      {y.okundu ? t.okundu : t.okunmadi}
                    </span>
                  )}
                </p>
                {yorumSilinebilir(y) &&
                  (silinecek === y.id ? (
                    <span className="flex flex-wrap items-center justify-end gap-2 pt-1">
                      <span className="text-xs">{t.silSoru}</span>
                      <Button type="button" size="sm" variant="destructive" disabled={bekliyor} onClick={() => sil(y.id)}>
                        {t.silOnay}
                      </Button>
                      <Button type="button" size="sm" variant="secondary" disabled={bekliyor} onClick={() => setSilinecek(null)}>
                        {tr.ortak.vazgec}
                      </Button>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setSilinecek(y.id)}
                      className="inline-flex items-center gap-1 justify-self-end rounded text-xs underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <Trash2 className="size-3" aria-hidden />
                      {t.sil}
                    </button>
                  ))}
              </div>
            </li>
          ))}
        </ol>
      )}

      <form onSubmit={gonder} className="grid gap-2">
        <Label htmlFor={alanId} className="sr-only">
          {t.etiket}
        </Label>
        <Textarea
          id={alanId}
          value={metin}
          onChange={(e) => setMetin(e.target.value)}
          maxLength={YORUM_SINIRI}
          placeholder={rol === "coach" ? t.yerTutucuKoc : t.yerTutucuOgrenci}
          className="min-h-16"
          disabled={bekliyor}
        />
        <div className="flex flex-wrap items-center justify-between gap-2">
          <p className="text-xs text-muted-foreground">{t.silIpucu}</p>
          <Button type="submit" className="h-10" disabled={bekliyor || !metin.trim()}>
            {bekliyor ? <LoaderCircle className="animate-spin" aria-hidden /> : <Send aria-hidden />}
            {bekliyor ? t.gonderiliyor : t.gonder}
          </Button>
        </div>
      </form>
      <HataMesaji>{hata}</HataMesaji>
    </section>
  );
}
