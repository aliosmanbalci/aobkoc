"use client";

import { useCallback, useEffect, useSyncExternalStore } from "react";
import { TEMA_ANAHTARI, UST_CUBUK_RENGI, temaGecerli, type Tema } from "@/lib/tema";

const SISTEM_KOYU = "(prefers-color-scheme: dark)";
const dinleyiciler = new Set<() => void>();

function seciliTema(): Tema {
  try {
    const t = localStorage.getItem(TEMA_ANAHTARI);
    return temaGecerli(t) ? t : "sistem";
  } catch {
    return "sistem";
  }
}

function koyuMu(tema: Tema): boolean {
  return tema === "koyu" || (tema === "sistem" && matchMedia(SISTEM_KOYU).matches);
}

/** Sınıfı, form denetimlerinin renk şemasını ve tarayıcının üst çubuk rengini günceller. */
function uygula(tema: Tema) {
  const koyu = koyuMu(tema);
  const html = document.documentElement;
  html.classList.toggle("dark", koyu);
  html.style.colorScheme = koyu ? "dark" : "light";
  // Elle seçilen tema telefonun ayarından farklı olabilir: theme-color etiketlerinin hepsi seçilen renge döner.
  const renk = koyu ? UST_CUBUK_RENGI.koyu : UST_CUBUK_RENGI.acik;
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
    m.content = renk;
  });
}

function abone(dinle: () => void) {
  dinleyiciler.add(dinle);
  return () => dinleyiciler.delete(dinle);
}

/** Seçili tema ve değiştirici. Sunucuda "sistem" döner (seçim yalnızca tarayıcıda bilinir). */
export function useTema(): [Tema, (t: Tema) => void] {
  const tema = useSyncExternalStore(abone, seciliTema, () => "sistem" as Tema);
  const degistir = useCallback((t: Tema) => {
    try {
      localStorage.setItem(TEMA_ANAHTARI, t);
    } catch {
      // Depolama kapalıysa seçim yalnızca bu açılış için geçerli olur.
    }
    uygula(t);
    dinleyiciler.forEach((d) => d());
  }, []);
  return [tema, degistir];
}

/**
 * Kök düzende bir kez: telefonun teması değişince ("Sistem" seçiliyse) ve başka sekmede seçim değişince
 * sayfayı günceller; theme-color etiketlerini ilk açılışta seçime göre düzeltir.
 */
export function TemaIzleyici() {
  useEffect(() => {
    uygula(seciliTema());
    const sorgu = matchMedia(SISTEM_KOYU);
    const sistemDegisti = () => uygula(seciliTema());
    const depoDegisti = (e: StorageEvent) => {
      if (e.key !== TEMA_ANAHTARI) return;
      uygula(seciliTema());
      dinleyiciler.forEach((d) => d());
    };
    sorgu.addEventListener("change", sistemDegisti);
    window.addEventListener("storage", depoDegisti);
    return () => {
      sorgu.removeEventListener("change", sistemDegisti);
      window.removeEventListener("storage", depoDegisti);
    };
  }, []);
  return null;
}
