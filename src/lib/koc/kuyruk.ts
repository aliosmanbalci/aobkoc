/**
 * İnceleme kuyruğunun süzgeci (öğrenci, gün, sıra): adres çubuğundan okunur ve bağlantılarda korunur,
 * böylece "Sonraki teslim" aynı süzgeçle ilerler. Hem sunucu hem tarayıcı tarafında kullanılır.
 */
import { uuidGecerli } from "@/lib/plan/gorev";
import { tarihGecerli, type Tarih } from "@/lib/tarih/hafta";

export type KuyrukFiltresi = { ogrenci?: string; gun?: Tarih; sira: "eski" | "yeni" };

const tek = (d: string | string[] | undefined) => (Array.isArray(d) ? d[0] : d);

export function kuyrukFiltresiOku(p: Record<string, string | string[] | undefined>): KuyrukFiltresi {
  const ogrenci = tek(p.ogrenci);
  const gun = tek(p.gun);
  return {
    ogrenci: uuidGecerli(ogrenci) ? ogrenci : undefined,
    gun: tarihGecerli(gun) ? gun : undefined,
    sira: tek(p.sira) === "yeni" ? "yeni" : "eski",
  };
}

/** "ogrenci=…&gun=…&sira=yeni" (varsayılanlar yazılmaz); boşsa "". */
export function kuyrukParametreleri(f: KuyrukFiltresi): string {
  const p = new URLSearchParams();
  if (f.ogrenci) p.set("ogrenci", f.ogrenci);
  if (f.gun) p.set("gun", f.gun);
  if (f.sira === "yeni") p.set("sira", "yeni");
  return p.toString();
}

export const kuyrukAdresi = (f: KuyrukFiltresi) => {
  const q = kuyrukParametreleri(f);
  return q ? `/koc/inceleme?${q}` : "/koc/inceleme";
};

export const incelemeAdresi = (gorevId: string, f: KuyrukFiltresi) => {
  const q = kuyrukParametreleri(f);
  return q ? `/koc/inceleme/${gorevId}?${q}` : `/koc/inceleme/${gorevId}`;
};
