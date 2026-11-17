/**
 * Açık / Koyu / Sistem teması. Seçim tarayıcıda (localStorage) tutulur; "Sistem" telefonun ayarına uyar.
 * Sayfa çizilmeden önce <head>'deki küçük betik (TEMA_BETIGI) doğru sınıfı koyar: beyaz yanıp sönme olmaz.
 */
export type Tema = "acik" | "koyu" | "sistem";

export const TEMALAR: readonly Tema[] = ["acik", "koyu", "sistem"];

export const TEMA_ANAHTARI = "tema";

/** Tarayıcının üst çubuk rengi (theme-color): globals.css'teki --background ile aynı. */
export const UST_CUBUK_RENGI = { acik: "#ffffff", koyu: "#0a0a0a" } as const;

/** Ana ekran simgesi ve açılış ekranının zemini (lacivert). */
export const MARKA_RENGI = "#1e3a8a";

export function temaGecerli(deger: unknown): deger is Tema {
  return TEMALAR.includes(deger as Tema);
}

/**
 * <head>'de, sayfa çizilmeden çalışır. React'tan bağımsızdır; bu yüzden düz metin olarak yazılmıştır.
 * Hata olursa (ör. depolama kapalı) sistem temasına düşer.
 */
export const TEMA_BETIGI = `(function(){try{var t=localStorage.getItem(${JSON.stringify(TEMA_ANAHTARI)});var k=t==="koyu"||(t!=="acik"&&matchMedia("(prefers-color-scheme: dark)").matches);var h=document.documentElement;h.classList.toggle("dark",k);h.style.colorScheme=k?"dark":"light"}catch(e){}})()`;
