/**
 * "Kullanıcı bir şeyin ortasında mı?" Uygulama ön plana dönünce sayfa kendiliğinden yenilenmeden önce sorulur
 * (src/components/pwa/on-plan-yenileme.tsx). Meşgulse yenilemek yerine "Yenilemek için dokun" şeridi çıkar.
 *
 * Meşgul sayılan durumlar:
 *  - açık bir pencere (ayrıntı, yorum, neden, koçun pencereleri…): ekranda role="dialog" öğesi var;
 *  - süren bir iş (ör. fotoğraf yükleme): `mesgulIsaretle` ile bildirilir;
 *  - sayfada (pencere dışında) bir alana yazılmış ve form henüz gönderilmemiş.
 */
const surenIsler = new Set<string>();
let alanDegisti = false;

export function mesgulIsaretle(anahtar: string, aktif: boolean): void {
  if (aktif) surenIsler.add(anahtar);
  else surenIsler.delete(anahtar);
}

export function alanDegistiIsaretle(): void {
  alanDegisti = true;
}

/** Form gönderilince veya başka sayfaya geçilince. */
export function alanDegisikliginiUnut(): void {
  alanDegisti = false;
}

export function mesgulMu(): boolean {
  if (surenIsler.size > 0 || alanDegisti) return true;
  return document.querySelector('[role="dialog"], [role="alertdialog"]') !== null;
}
