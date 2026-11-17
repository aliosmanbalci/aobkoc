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
    girisYap: "Giriş yap",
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
  ortak: {
    yukleniyor: "Yükleniyor…",
    cikis: "Çıkış",
    eposta: "E-posta",
    beklenmeyenHata: "Bir şeyler ters gitti. Lütfen tekrar deneyin.",
    cokDeneme: "Çok fazla deneme yapıldı. Birkaç dakika bekleyip tekrar deneyin.",
    zorunluAlan: "zorunlu",
    secin: "Seçin",
  },
  giris: {
    baslik: "Giriş yap",
    aciklama: "Koçunuzun açtığı hesabın e-postası ve şifresiyle giriş yapın.",
    sifre: "Şifre",
    gonder: "Giriş yap",
    gonderiliyor: "Giriş yapılıyor…",
    sifremiUnuttum: "Şifremi unuttum",
    hatalar: {
      eksik: "E-posta ve şifreyi girin.",
      bilgiYanlis: "E-posta veya şifre hatalı.",
      desteklenmeyenRol: "Bu hesap türü için henüz bir ekran yok.",
    },
  },
  sifremiUnuttum: {
    baslik: "Şifremi unuttum",
    aciklama:
      "Hesabınızın e-posta adresini girin, şifre yenileme bağlantısı gönderelim.",
    gonder: "Bağlantı gönder",
    gonderiliyor: "Gönderiliyor…",
    gonderildi:
      "Bu adrese kayıtlı bir hesap varsa şifre yenileme bağlantısı gönderildi. Gelen kutunuzu ve gereksiz (spam) klasörünü kontrol edin.",
    kocaSor: "E-posta gelmezse koçunuzdan yeni bir bağlantı isteyin.",
    giriseDon: "Girişe dön",
    hatalar: {
      eposta: "Geçerli bir e-posta adresi girin.",
    },
  },
  sifre: {
    yeni: "Yeni şifre",
    tekrar: "Yeni şifre (tekrar)",
    kural: "En az 8 karakter.",
    hatalar: {
      kisa: "Şifre en az 8 karakter olmalı.",
      eslesmiyor: "İki şifre aynı değil.",
      ayni: "Yeni şifre eskisiyle aynı olamaz.",
      zayif: "Bu şifre çok zayıf. Daha uzun veya farklı bir şifre seçin.",
      baglantiGecersiz:
        "Bu bağlantının süresi dolmuş ya da daha önce kullanılmış. Koçunuzdan yeni bir bağlantı isteyin.",
    },
  },
  davet: {
    baslik: "Hoş geldin!",
    aciklama:
      "Hesabını kullanmaya başlamak için bir şifre belirle. Bundan sonra e-posta adresin ve bu şifreyle giriş yapacaksın.",
    gonder: "Kaydet ve başla",
    gonderiliyor: "Kaydediliyor…",
    baglantiYok:
      "Bağlantı eksik. Koçunuzun gönderdiği bağlantıyı açın veya yeni bir bağlantı isteyin.",
  },
  sifreYenile: {
    baslik: "Yeni şifre belirle",
    aciklama: "Hesabınız için yeni bir şifre belirleyin.",
    gonder: "Şifreyi kaydet",
    gonderiliyor: "Kaydediliyor…",
    baglantiYok:
      "Bağlantı eksik veya geçersiz. Yeni bir bağlantı isteyebilirsiniz.",
    yeniBaglantiIste: "Yeni bağlantı iste",
  },
  kvkk: {
    baslik: "Kişisel verilerin korunması",
    metniGoster: "Aydınlatma metnini oku",
    metinBaslik: "Aydınlatma metni",
    metin: [
      "Veri sorumlusu: Sizi bu platforma davet eden YKS koçunuz.",
      "İşlenen veriler: Adınız, e-posta adresiniz, telefonunuz, sınıfınız, alanınız ve hedefiniz; haftalık çalışma planınız, görevlerinizin durumu, girdiğiniz soru ve süre bilgileri, yüklediğiniz fotoğraflar ve koçunuzla yazışmalarınız.",
      "Amaç: Koçluk hizmetinin yürütülmesi; haftalık planlamanın yapılması, çalışmalarınızın takip edilmesi ve size geri bildirim verilmesi.",
      "Aktarım ve saklama: Verileriniz, platformun barındırıldığı bulut altyapısında (yurt dışında bulunabilecek sunucularda) saklanır, başka hiçbir kişi veya kurumla paylaşılmaz. Fotoğraflar yalnızca siz ve koçunuz tarafından görülebilir. Verileriniz sınav dönemi sonuna kadar saklanır.",
      "Haklarınız: 6698 sayılı KVKK'nın 11. maddesi uyarınca verilerinizin işlenip işlenmediğini öğrenme, düzeltilmesini veya silinmesini isteme gibi haklara sahipsiniz. Platformdan ayrıldığınızda verilerinizin silinmesini koçunuzdan isteyebilirsiniz.",
    ],
    aydinlatma: "Aydınlatma metnini okudum.",
    acikRiza:
      "Kişisel verilerimin aydınlatma metninde belirtilen amaçlarla işlenmesine ve yurt dışında bulunabilecek sunucularda saklanmasına açık rıza veriyorum.",
    resitDegil: "18 yaşından küçüğüm.",
    veliOnayi:
      "Velimin bu platformu kullanmama ve verilerimin işlenmesine onay verdiğini beyan ederim.",
    hatalar: {
      aydinlatma: "Devam etmek için aydınlatma metnini okuduğunuzu işaretleyin.",
      acikRiza: "Devam etmek için açık rıza kutusunu işaretleyin.",
      veliOnayi: "18 yaşından küçükseniz velinizin onayı gerekir.",
    },
  },
  onay: {
    baslik: "Bir adım kaldı",
    aciklama: "Platformu kullanmaya devam etmek için aşağıdaki onayları verin.",
    gonder: "Onayla ve devam et",
    gonderiliyor: "Kaydediliyor…",
  },
  bugun: {
    baslik: "Bugün",
    yakinda: "Görevlerin burada görünecek.",
  },
  koc: {
    baslik: "Öğrencilerim",
    ogrenciEkle: "Öğrenci ekle",
    bos: "Henüz öğrenci eklemediniz. İlk öğrencinizi ekleyip davet bağlantısını gönderin.",
    durum: {
      aktif: "Aktif",
      davetBekliyor: "Davet bekliyor",
    },
    yeniBaglanti: "Yeni bağlantı üret",
    baglantiUretiliyor: "Üretiliyor…",
    listeyeDon: "Öğrencilere dön",
    form: {
      baslik: "Öğrenci ekle",
      aciklama:
        "Öğrencinin hesabı açılır ve ona göndereceğiniz bir davet bağlantısı üretilir. E-posta gönderilmez.",
      adSoyad: "Ad soyad",
      eposta: "E-posta",
      epostaIpucu: "Öğrenci bu adresle giriş yapar; şifresini unutursa yenileme bağlantısı buraya gider.",
      telefon: "Telefon",
      telefonIpucu: "Davet bağlantısını WhatsApp'tan göndermek için. Örn. 0532 123 45 67",
      sinif: "Sınıf",
      alan: "Alan",
      hedef: "Hedef",
      hedefIpucu: "İsteğe bağlı. Örn. İTÜ Bilgisayar Mühendisliği",
      haftaBasi: "Hafta başlangıç günü",
      haftaBasiIpucu: "Haftalık plan bu günden başlar.",
      kaydet: "Öğrenciyi ekle",
      kaydediliyor: "Ekleniyor…",
      baskaOgrenci: "Başka öğrenci ekle",
    },
    ozet: {
      telefonYok: "Telefon yok",
    },
    hatalar: {
      adSoyad: "Ad soyad girin.",
      eposta: "Geçerli bir e-posta adresi girin.",
      epostaKayitli: "Bu e-postayla kayıtlı bir hesap zaten var.",
      telefon: "Geçerli bir cep telefonu numarası girin (ör. 0532 123 45 67).",
      sinif: "Sınıf seçin.",
      alan: "Alan seçin.",
      haftaBasi: "Hafta başlangıç gününü seçin.",
      ogrenciBulunamadi: "Öğrenci bulunamadı.",
      baglantiUretilemedi:
        "Öğrenci eklendi ama bağlantı üretilemedi. Listeden “Yeni bağlantı üret” ile tekrar deneyin.",
    },
    baglanti: {
      davetBaslik: "Davet bağlantısı hazır",
      yenilemeBaslik: "Şifre yenileme bağlantısı hazır",
      aciklama:
        "Bağlantıyı öğrenciye WhatsApp'tan gönderin. 24 saat geçerlidir; yeni bağlantı üretirseniz bu bağlantı geçersiz olur.",
      etiket: "Bağlantı",
      kopyala: "Kopyala",
      kopyalandi: "Kopyalandı",
      whatsapp: "WhatsApp'ta gönder",
      davetMesaji: (ad: string, baglanti: string) =>
        `Merhaba ${ad}, YKS Koçluk hesabın hazır. Şifreni belirlemek için bu bağlantıyı aç (24 saat geçerli): ${baglanti}`,
      yenilemeMesaji: (ad: string, baglanti: string) =>
        `Merhaba ${ad}, YKS Koçluk şifreni yenilemek için bu bağlantıyı aç (24 saat geçerli): ${baglanti}`,
    },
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
    /** profiles.grade değerleri */
    sinif: {
      "9": "9. sınıf",
      "10": "10. sınıf",
      "11": "11. sınıf",
      "12": "12. sınıf",
      mezun: "Mezun",
    },
    /** profiles.week_start_day: 1 = Pazartesi … 7 = Pazar */
    gun: {
      1: "Pazartesi",
      2: "Salı",
      3: "Çarşamba",
      4: "Perşembe",
      5: "Cuma",
      6: "Cumartesi",
      7: "Pazar",
    },
  },
} as const;
