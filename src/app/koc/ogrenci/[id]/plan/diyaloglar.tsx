"use client";

import { useState } from "react";
import { HataMesaji, OnayKutusu } from "@/components/form";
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
import { gunAdi, gunAy } from "@/lib/tarih/bicim";
import type { Tarih } from "@/lib/tarih/hafta";

type Temel = { acik: boolean; onKapat: () => void };

function Pencere({
  acik,
  onKapat,
  baslik,
  aciklama,
  children,
}: Temel & { baslik: string; aciklama?: React.ReactNode; children: React.ReactNode }) {
  return (
    <Dialog open={acik} onOpenChange={(a) => !a && onKapat()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{baslik}</DialogTitle>
          {aciklama && <DialogDescription>{aciklama}</DialogDescription>}
        </DialogHeader>
        {children}
      </DialogContent>
    </Dialog>
  );
}

const gunYazisi = (g: Tarih) => `${gunAdi(g)}, ${gunAy(g)}`;

/** Görevi haftanın başka bir gününe taşı (telefonda ve klavyede sürükle-bırakın yerine). */
export function TasiDiyalogu({
  gunler,
  mevcut,
  onSec,
  ...temel
}: Temel & { gunler: Tarih[]; mevcut?: Tarih; onSec: (tarih: Tarih) => void }) {
  return (
    <Pencere {...temel} baslik={tr.plan.tasi.baslik} aciklama={tr.plan.tasi.aciklama}>
      <div className="grid gap-2">
        {gunler.map((g) => (
          <Button
            key={g}
            variant="outline"
            className="h-10 justify-start"
            disabled={g === mevcut}
            onClick={() => onSec(g)}
          >
            {gunYazisi(g)}
          </Button>
        ))}
      </div>
    </Pencere>
  );
}

/** Görevi haftanın bir veya daha fazla gününe kopyala. */
export function KopyalaDiyalogu({
  gunler,
  onKopyala,
  ...temel
}: Temel & { gunler: Tarih[]; onKopyala: (tarihler: Tarih[]) => void }) {
  return (
    <Pencere {...temel} baslik={tr.plan.kopyala.baslik} aciklama={tr.plan.kopyala.aciklama}>
      {temel.acik && <KopyalaFormu gunler={gunler} onKopyala={onKopyala} />}
    </Pencere>
  );
}

function KopyalaFormu({ gunler, onKopyala }: { gunler: Tarih[]; onKopyala: (tarihler: Tarih[]) => void }) {
  const [secili, setSecili] = useState<Tarih[]>([]);
  const [hata, setHata] = useState<string>();
  return (
    <form
      className="grid gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        if (!secili.length) return setHata(tr.plan.hatalar.gunSecin);
        onKopyala(gunler.filter((g) => secili.includes(g)));
      }}
    >
      <div className="grid gap-3">
        {gunler.map((g) => (
          <OnayKutusu
            key={g}
            id={`kopya-${g}`}
            name="gun"
            checked={secili.includes(g)}
            onChange={(e) => setSecili((s) => (e.target.checked ? [...s, g] : s.filter((x) => x !== g)))}
          >
            {gunYazisi(g)}
          </OnayKutusu>
        ))}
      </div>
      <HataMesaji>{hata}</HataMesaji>
      <DialogFooter>
        <DialogClose render={<Button variant="outline" className="h-10" />}>{tr.ortak.vazgec}</DialogClose>
        <Button type="submit" className="h-10">
          {tr.plan.kopyala.gonder}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** Onay penceresi: başlık, açıklama, Vazgeç ve onay düğmesi (onay yoksa yalnızca Kapat). */
export function OnayDiyalogu({
  baslik,
  aciklama,
  uyari,
  onayMetni,
  tehlikeli,
  onOnayla,
  ...temel
}: Temel & {
  baslik: string;
  aciklama?: React.ReactNode;
  uyari?: string;
  onayMetni?: string;
  tehlikeli?: boolean;
  onOnayla?: () => void;
}) {
  return (
    <Pencere {...temel} baslik={baslik} aciklama={aciklama}>
      <HataMesaji>{uyari}</HataMesaji>
      <DialogFooter>
        <DialogClose render={<Button variant="outline" className="h-10" />}>
          {onOnayla ? tr.ortak.vazgec : tr.ortak.kapat}
        </DialogClose>
        {onOnayla && onayMetni && (
          <Button variant={tehlikeli ? "destructive" : "default"} className="h-10" onClick={onOnayla}>
            {onayMetni}
          </Button>
        )}
      </DialogFooter>
    </Pencere>
  );
}
