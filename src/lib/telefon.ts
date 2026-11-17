/**
 * Türkiye cep telefonu numarasını "905XXXXXXXXX" biçimine çevirir (WhatsApp bağlantısı için).
 * "0532 123 45 67", "532 123 45 67", "+90 532 123 45 67" gibi yazımları kabul eder.
 */
export function telefonNormallestir(girdi: string): string | null {
  let rakamlar = girdi.replace(/\D/g, "");
  if (rakamlar.startsWith("00")) rakamlar = rakamlar.slice(2);
  if (rakamlar.length === 11 && rakamlar.startsWith("0")) rakamlar = `90${rakamlar.slice(1)}`;
  if (rakamlar.length === 10 && rakamlar.startsWith("5")) rakamlar = `90${rakamlar}`;
  return /^905\d{9}$/.test(rakamlar) ? rakamlar : null;
}

/** "905321234567" → "0532 123 45 67" */
export function telefonGoster(telefon: string | null): string {
  if (!telefon) return "";
  const m = /^90(\d{3})(\d{3})(\d{2})(\d{2})$/.exec(telefon);
  return m ? `0${m[1]} ${m[2]} ${m[3]} ${m[4]}` : telefon;
}

export function whatsappBaglantisi(telefon: string, mesaj: string) {
  return `https://wa.me/${telefon}?text=${encodeURIComponent(mesaj)}`;
}
