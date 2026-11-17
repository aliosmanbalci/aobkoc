/** Tarayıcının uygulama olarak (ana ekrandan / Dock'tan) açılıp açılmadığı ve cihaz türü. Yalnızca tarayıcıda. */

export type Cihaz = "iphone" | "android" | "mac" | "diger";

export function uygulamaOlarakAcik(): boolean {
  return (
    matchMedia("(display-mode: standalone)").matches ||
    // iPhone Safari'nin eski özelliği
    (navigator as Navigator & { standalone?: boolean }).standalone === true
  );
}

export function cihazTuru(): Cihaz {
  const ua = navigator.userAgent;
  if (/iPhone|iPad|iPod/.test(ua)) return "iphone";
  // iPad, masaüstü Safari gibi kendini "Macintosh" diye tanıtır; dokunmatik ekranından ayrılır.
  if (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1) return "iphone";
  if (/Android/.test(ua)) return "android";
  if (/Macintosh/.test(ua)) return "mac";
  return "diger";
}
