/**
 * Arayüzdeki tüm Türkçe metinler bu dosyada tutulur.
 * Bileşenlere doğrudan metin yazılmaz; ileride çeviri eklemek için tek kaynak burasıdır.
 */
import type { Database } from "@/lib/supabase/database.types";

type Enums = Database["public"]["Enums"];

export const tr = {
  uygulama: {
    ad: "YKS Koçluk",
    aciklama: "Haftalık planlama ve günlük görev takip platformu",
  },
  anaSayfa: {
    baslik: "YKS Koçluk Takip Platformu",
    altBaslik:
      "Koçunuzun hazırladığı haftalık planı takip edin, görevlerinizi işaretleyin, çalışmanızı paylaşın.",
    yakinda: "Giriş ekranı yakında burada olacak.",
  },
  sistemDurumu: {
    baslik: "Sistem durumu",
    supabase: "Veritabanı bağlantısı",
    kontrolEdiliyor: "Kontrol ediliyor…",
    bagli: "Bağlı",
    yapilandirilmadi: "Yapılandırılmadı",
    hata: "Bağlantı hatası",
    yapilandirmaIpucu:
      ".env.local dosyasına Supabase adresini ve anahtarını girip sunucuyu yeniden başlatın.",
    hataIpucu:
      "Supabase adresini ve anahtarını kontrol edin. Proje duraklatılmış olabilir.",
  },
  /** Veritabanı enum değerlerinin kullanıcıya gösterilen karşılıkları. */
  secenekler: {
    alan: {
      SAY: "Sayısal",
      EA: "Eşit Ağırlık",
      SOZ: "Sözel",
      DIL: "Dil",
    } satisfies Record<Enums["student_field"], string>,
    sinav: {
      TYT: "TYT",
      AYT: "AYT",
      YDT: "YDT",
    } satisfies Record<Enums["exam_type"], string>,
    gorevTuru: {
      konu_calisma: "Konu çalışma",
      soru_cozumu: "Soru çözümü",
      tekrar: "Tekrar",
      video_ders: "Video ders",
      deneme: "Deneme",
      paragraf_okuma: "Paragraf/Okuma",
      diger: "Diğer",
    } satisfies Record<Enums["task_type"], string>,
    gorevDurumu: {
      bekliyor: "Bekliyor",
      tamamlandi: "Tamamlandı",
      kismen: "Kısmen yapıldı",
      yapilamadi: "Yapılamadı",
    } satisfies Record<Enums["task_status"], string>,
    incelemeDurumu: {
      onaylandi: "Onaylandı",
      tekrar_et: "Tekrar et",
    } satisfies Record<Enums["review_status"], string>,
  },
} as const;
