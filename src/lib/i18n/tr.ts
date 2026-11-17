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
    kapat: "Kapat",
    vazgec: "Vazgeç",
    kaydet: "Kaydet",
    kaydediliyor: "Kaydediliyor…",
    kaydedildi: "Kaydedildi",
  },
  tarih: {
    aylar: [
      "Ocak", "Şubat", "Mart", "Nisan", "Mayıs", "Haziran",
      "Temmuz", "Ağustos", "Eylül", "Ekim", "Kasım", "Aralık",
    ],
    gunKisa: { 1: "Pzt", 2: "Sal", 3: "Çar", 4: "Per", 5: "Cum", 6: "Cmt", 7: "Paz" },
    bugun: "Bugün",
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
  ogrenci: {
    menu: {
      etiket: "Ana menü",
      bugun: "Bugün",
      hafta: "Hafta",
    },
    bugun: {
      baslik: "Bugün",
      gorevYok: "Bugün için görev yok.",
      gerideKalanlar: "Geride kalanlar",
      gerideAciklama: "Bu görevler kilitlenmeden önce işaretleyebilirsin.",
    },
    gun: {
      gorevYok: "Bu gün için görev yok.",
      oncekiGun: "Önceki gün",
      sonrakiGun: "Sonraki gün",
      bugune: "Bugün",
      haftaya: "Haftaya dön",
    },
    /** "Dün", "2 gün önce" (Geride kalanlar bölümünde) */
    gunOnce: (n: number) => (n === 1 ? "Dün" : `${n} gün önce`),
    ilerleme: {
      etiket: "Günün ilerlemesi",
      metin: (tamamlanan: number, toplam: number) => `Tamamlanan: ${tamamlanan} / ${toplam}`,
    },
    hafta: {
      baslik: "Hafta",
      hedefler: "Haftanın hedefleri",
      planYok: "Bu hafta için yayınlanmış plan yok.",
      oncekiHafta: "Önceki hafta",
      sonrakiHafta: "Sonraki hafta",
      buHafta: "Bu haftaya dön",
      gorevSayisi: (tamamlanan: number, toplam: number) => `${tamamlanan}/${toplam}`,
    },
    /** Hafta ekranında günün özeti */
    gunDurumu: {
      tamam: "Tamamlandı",
      devam: "Devam ediyor",
      kismen: "Kısmen",
      geride: "Geride",
      bekliyor: "Bekliyor",
      bos: "Görev yok",
    },
    /** Durum düğmelerinin kısa adları */
    dugme: {
      etiket: "Görevin durumu",
      tamamlandi: "Tamamlandı",
      kismen: "Kısmen",
      yapilamadi: "Yapılamadı",
      geriAlIpucu: "Seçili duruma tekrar dokunursan görev “Bekliyor”a döner.",
    },
    kilitli: "Kilitlendi: 2 günden eski görevler değiştirilemez.",
    fotograf: {
      gerekli: "Fotoğraf gerekli",
      yakinda:
        "Bu görev fotoğraf istiyor. Fotoğraf yükleme yakında açılacak; o zamana kadar “Kısmen” veya “Yapılamadı” seçebilirsin.",
    },
    neden: {
      baslik: "Neden yapılamadı?",
      aciklama: "Koçun görecek. Kısa yazman yeterli.",
      etiket: "Neden",
      yerTutucu: "Örn. Okulda deneme sınavı vardı",
      hazir: ["Zaman yetmedi", "Konuyu anlamadım", "Hastaydım", "Kaynak yanımda değildi"],
      kaydet: "Kaydet",
      goster: "Neden:",
      duzenle: "Nedeni düzenle",
    },
    hatalar: {
      kilitli: "Bu görev kilitlendi: 2 günden eski görevler değiştirilemez.",
      fotograf: "Bu görev için önce fotoğraf yüklemelisin. Şimdilik “Kısmen” veya “Yapılamadı” seçebilirsin.",
      neden: "“Yapılamadı” için kısa bir neden yaz.",
      uzun: "Neden en fazla 500 karakter olabilir.",
      gorevBulunamadi: "Bu görev artık yok ya da koçun planı değiştirdi. Sayfa güncellendi.",
    },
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
    haftalikPlan: "Haftalık plan",
    buHaftaninPlani: "Bu haftanın planı",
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
  plan: {
    baslik: "Haftalık plan",
    oncekiHafta: "Önceki hafta",
    sonrakiHafta: "Sonraki hafta",
    buHafta: "Bu hafta",
    durum: {
      yok: "Plan yok",
      draft: "Taslak",
      published: "Yayında",
    },
    yayinla: "Yayınla",
    taslagaAl: "Taslağa al",
    yayinUyarisi: "Plan yayında. Yaptığınız her değişikliği öğrenci hemen görür.",
    taslakBilgisi: "Plan taslak. Siz yayınlayana kadar öğrenci bu haftayı görmez.",
    taslagaAlOnay: {
      baslik: "Plan taslağa alınsın mı?",
      aciklama:
        "Öğrenci bu haftanın görevlerini siz tekrar yayınlayana kadar göremez. Öğrenci haftada işlem yaptıysa taslağa alınamaz.",
    },
    gorevEkle: "Görev ekle",
    gorevYok: "Görev yok",
    gunlerArasiGecis: "Günler",
    soru: (n: number) => `${n} soru`,
    dakika: (n: number) => `${n} dk`,
    fotografZorunlu: "Fotoğraf zorunlu",
    teslimVar: "Teslim var",
    kaydediliyor: "Kaydediliyor…",
    surukle: {
      talimat: "Görevi fareyle sürükleyip başka bir güne bırakabilirsiniz. Klavyede görev menüsündeki “Başka güne taşı”yı kullanın.",
      basladi: (gorev: string) => `${gorev} taşınıyor.`,
      uzerinde: (gun: string) => `${gun} üzerinde.`,
      birakildi: (gun: string) => `${gun} gününe bırakıldı.`,
      iptal: "Taşıma iptal edildi.",
    },
    menu: {
      ac: "Görev işlemleri",
      duzenle: "Düzenle",
      tasi: "Başka güne taşı",
      kopyala: "Başka günlere kopyala",
      sil: "Sil",
    },
    form: {
      yeniBaslik: "Yeni görev",
      duzenleBaslik: "Görevi düzenle",
      aciklamaMetni: "Yalnızca ders ve açıklama zorunlu.",
      gun: "Gün",
      ders: "Ders",
      dersSecin: "Ders seçin",
      listedeYok: "Listede olmayan",
      konu: "Konu",
      konuYerTutucu: "Örn. Problemler",
      aciklama: "Açıklama",
      aciklamaYerTutucu: "Örn. Problemler testi 1–3",
      tur: "Tür",
      hedefSoru: "Hedef soru",
      hedefDakika: "Hedef süre (dk)",
      kaynak: "Kaynak",
      kaynakYerTutucu: "Örn. X Yayınları",
      fotografZorunlu: "Öğrenci fotoğraf yüklesin",
      kaydetVeYeni: "Kaydet ve yeni ekle",
      kaydet: "Kaydet",
      klavyeIpucu: "Enter: kaydet ve yenisine geç · Esc: kapat",
      eklendi: (ozet: string) => `Eklendi: ${ozet}`,
    },
    tasi: {
      baslik: "Başka güne taşı",
      aciklama: "Görevin taşınacağı günü seçin.",
    },
    kopyala: {
      baslik: "Başka günlere kopyala",
      aciklama: "Görevin kopyalanacağı günleri seçin. Kopyalar “Bekliyor” durumunda başlar.",
      gonder: "Kopyala",
    },
    sil: {
      baslik: "Görev silinsin mi?",
      aciklama: "Görev kalıcı olarak silinir.",
      onay: "Sil",
    },
    gecenHafta: {
      dugme: "Geçen haftayı kopyala",
      baslik: "Geçen haftayı kopyala",
      aciklama:
        "Geçen haftanın görevleri bu haftanın aynı günlerine kopyalanır. Durumlar ve inceleme sonuçları sıfırlanır; haftalık hedefler ve özel not kopyalanmaz.",
      doluUyari: (n: number) =>
        `Bu haftada zaten ${n} görev var. Geçen haftanın görevleri bunlara eklenecek; mevcut görevler silinmez.`,
      kopyala: "Kopyala",
      ekle: "Yine de ekle",
      bos: "Geçen haftaya görev girilmemiş.",
      doluHata: "Bu arada bu haftaya görev eklenmiş. Sayfayı yenileyip tekrar deneyin.",
    },
    notlar: {
      hedefBaslik: "Haftalık hedefler",
      hedefRozet: "Öğrenci görür",
      hedefIpucu: "Görüşmede belirlediğiniz hedefler. Plan yayındayken öğrenci görür.",
      hedefYerTutucu: "Örn. TYT Matematik'te günde 40 soru; paragraf hızını artırmak",
      ozelBaslik: "Özel not",
      ozelRozet: "Yalnızca siz görürsünüz",
      ozelIpucu: "Öğrenciye hiçbir koşulda gösterilmez.",
      ozelYerTutucu: "Örn. Bu hafta motivasyonu düşüktü; cuma günü kısa bir görüşme yap.",
    },
    hatalar: {
      ders: "Ders seçin.",
      aciklama: "Açıklama yazın.",
      sayi: "Hedefler 0 veya daha büyük bir tam sayı olmalı.",
      uzun: "Metin çok uzun.",
      gun: "Gün bu haftanın içinde olmalı.",
      hafta: "Geçersiz hafta.",
      bosYayin: "Görevi olmayan bir hafta yayınlanamaz.",
      taslagaAlinamaz:
        "Öğrenci bu haftada işlem yaptığı için (görev işaretledi, teslim girdi veya yorum yazdı) plan taslağa alınamaz.",
      gorevBulunamadi: "Görev bulunamadı. Sayfayı yenileyin.",
      islemliSilinemez:
        "Öğrenci bu görevi işaretlediği veya teslim girdiği için görev silinemez. Gerekirse görevi düzenleyebilirsiniz.",
      gunSecin: "En az bir gün seçin.",
    },
  },
  /**
   * Ders listesi (şimdilik sabit). Anahtar veritabanına yazılan koddur (tasks.subject),
   * değer ekranda gösterilen addır. tasks.subject serbest metindir: listede olmayan bir değer
   * ekranda olduğu gibi gösterilir.
   */
  dersler: {
    TYT: {
      turkce: "Türkçe",
      matematik: "Matematik",
      geometri: "Geometri",
      fizik: "Fizik",
      kimya: "Kimya",
      biyoloji: "Biyoloji",
      tarih: "Tarih",
      cografya: "Coğrafya",
      felsefe: "Felsefe",
      din: "Din Kültürü",
    },
    AYT: {
      matematik: "Matematik",
      geometri: "Geometri",
      fizik: "Fizik",
      kimya: "Kimya",
      biyoloji: "Biyoloji",
      edebiyat: "Türk Dili ve Edebiyatı",
      tarih_1: "Tarih-1",
      cografya_1: "Coğrafya-1",
      tarih_2: "Tarih-2",
      cografya_2: "Coğrafya-2",
      felsefe_grubu: "Felsefe Grubu",
      din: "Din Kültürü",
    },
    YDT: {
      ingilizce: "İngilizce",
      almanca: "Almanca",
      arapca: "Arapça",
      fransizca: "Fransızca",
      rusca: "Rusça",
    },
  } satisfies Record<Enums["exam_type"], Record<string, string>>,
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
