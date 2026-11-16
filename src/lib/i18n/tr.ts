/**
 * Arayüzdeki tüm Türkçe metinler bu dosyada tutulur.
 * Bileşenlere doğrudan metin yazılmaz; ileride çeviri eklemek için tek kaynak burasıdır.
 */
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
} as const;
