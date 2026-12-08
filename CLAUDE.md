# YKS Koçluk Takip Platformu

Kaynak doküman: [docs/YKS_Kocluk_Platformu_Proje_Dokumani.pdf](docs/YKS_Kocluk_Platformu_Proje_Dokumani.pdf) (v1.0, 17 Kasım 2026).
Bu dosya o dokümanın özetidir. Ayrıntıda çelişki olursa PDF geçerlidir.

## Proje özeti

YKS'ye hazırlanan öğrencilerle çalışan bir koçun haftalık planlama ve günlük görev takip platformu.
- **Koç** haftanın başında öğrenciyle görüşür ve haftanın her günü için görev girer (ör. "Pazartesi: TYT Matematik – Problemler, 60 soru, X Yayınları"). Planı "Yayınla" deyince öğrenci görür.
- **Öğrenci** her gün "Bugün" ekranında görevlerini görür, durumunu işaretler, soru sayılarını ve süreyi girer, fotoğraf yükler.
- **Koç** tüm öğrencileri tek panelden izler, teslimleri ve fotoğrafları inceler, "Onayla" / "Tekrar et" der, yorum yazar.
- **Veli** (Faz 3, opsiyonel): yalnızca okuma erişimi.

Platform **PWA** olarak geliştirilir (mağaza uygulaması yok). Mimari, ileride aynı arka uçla Capacitor veya Expo istemcisine geçişe uygun kalmalıdır.

## Teknoloji seçimleri

| Katman | Seçim |
|---|---|
| Ön yüz | Next.js (App Router) + TypeScript |
| Arayüz | Tailwind CSS + shadcn/ui |
| Arka uç | Supabase (PostgreSQL, Auth, Storage), RLS her tabloda açık |
| Barındırma | Vercel |
| PWA | Web app manifest + service worker (web push) |
| Fotoğraf | Tarayıcıda sıkıştırma (browser-image-compression): uzun kenar ≤ 1600 px, JPEG ~%70 |
| Tarih/saat | date-fns, saat dilimi **Europe/Istanbul** |

Paket yöneticisi: npm. Gizli anahtarlar `.env.local` içinde tutulur ve asla commit edilmez.

## Veri modeli (Supabase migration'ları)

Şemanın gerçek hâli `supabase/migrations/` ve `src/lib/supabase/database.types.ts`'tedir; aşağıdaki tablo özettir.
Tüm tablolarda `created_at`, `updated_at` bulunur. `profiles.id` doğrudan `auth.users.id`'dir (ayrı `user_id` yok), diğer tablolarda `id` uuid'dir.
Enum değerleri ASCII koddur (ör. `SOZ`, `soru_cozumu`, `tamamlandi`); Türkçe etiketleri `tr.secenekler` içindedir.

| Tablo | Temel alanlar | Not |
|---|---|---|
| `profiles` | id (= auth.users.id), role (coach/student/parent), full_name, phone, coach_id, grade, field (SAY/EA/SOZ/DIL), target, week_start_day (1=Pzt…7=Paz), exam_date, archived, last_seen_at | Auth trigger'ı açar |
| `weeks` | student_id, start_date, status (draft/published), goals | (student_id, start_date) tekil; aynı öğrencinin haftaları çakışamaz (`weeks_cakismaz`, 23P01) |
| `week_coach_notes` | week_id (tekil), body | Koçun özel notu; öğrenci için hiçbir politika yok |
| `tasks` | week_id, student_id, date, exam (TYT/AYT/YDT), subject, topic, type, target_questions, target_minutes, resource, description, photo_required, sort_order, status, review_status, student_activity_at, repeated_from | Planın her satırı |
| `submissions` | task_id (tekil), solved, correct, wrong, blank, minutes, note, reason_if_failed, net (otomatik), submitted_at | Görev başına bir teslim |
| `submission_photos` | submission_id, storage_path, width, height | Özel (private) bucket |
| `comments` | task_id, author_id, body (≤ 1000), read_at | Görev altındaki yazışma; düzenleme yok |
| `consents` | user_id, version, explicit_consent, is_minor, parent_consent | KVKK onay kaydı; yalnızca kişi kendi adına ekler, kimse değiştiremez/silemez (kişi silinince cascade ile gider) |
| `student_deletions` | coach_id, deleted_at, had_consent, photo_count | Silinen öğrencinin **kişisel verisiz** kaydı (ad, iletişim, kimlik yok); koç kendi adına ekler ve yalnızca kendininkini görür; değiştirilemez/silinemez |
| `push_subscriptions` | user_id, endpoint (tekil), p256dh, auth | Cihaz başına web push aboneliği; kişi yalnızca kendininkini ekler/görür/siler (güncelleme yok); kişi silinince cascade |
| `notification_events` | recipient_id, event_key (tekil) | Bildirilmiş olaylar (aynı olay iki kez bildirilmesin); yalnızca secret key; kişisel veri yok |
| `mock_exams` | student_id, date, exam_type, name, results (JSON) | Faz 2, henüz yok |
| `templates` | coach_id, name, kind (task/week), payload (JSON) | Faz 2, henüz yok |
| `daily_checkins` | student_id, date, energy (1–5), note | Faz 2, henüz yok |

**Görev alanları:** Yalnızca *ders* ve *açıklama* zorunludur. Görev türleri: Konu çalışma, Soru çözümü, Tekrar, Video ders, Deneme, Paragraf/Okuma, Diğer.

**Görev durumu (`status`):** Bekliyor (gri), Tamamlandı (yeşil), Kısmen yapıldı (sarı), Yapılamadı (kırmızı, öğrenci kısa neden yazar).
**İnceleme durumu (`review_status`):** Onaylandı / Tekrar et. "Tekrar et" denen görev koçun seçtiği bir güne kopyalanabilir.

**Teslim:** çözülen, doğru, yanlış, boş, süre, not, en fazla **10 fotoğraf**. Net = doğru − yanlış / 4.

## Kurallar

### Güvenlik ve KVKK
- Her tabloda RLS açık. Öğrenci yalnızca kendi kayıtlarını, koç yalnızca kendisine bağlı öğrencilerin kayıtlarını görür.
- Koçun özel notu (`week_coach_notes`) öğrenciye **hiçbir koşulda** gönderilmez. Öğrenci `goals` alanını görür, özel notları görmez.
- Fotoğraflar private bucket'ta (`submission-photos`, yol `{student_id}/{submission_id}/{dosya}`) tutulur, yalnızca kısa süreli imzalı URL ile gösterilir.
- Yetki yardımcıları `private` şemasındadır (API'ye açık değil). Öğrencinin görevde yalnızca `status` değiştirmesi ve 2 gün kilidi trigger'dadır (42501). `anon` rolünün public tablolarda yetkisi yoktur.
- Yorumlar: `comments`'te güncelleme politikası yoktur (düzenleme yok; `read_at` API'den yazılamaz). Okundu işareti yalnızca `public.mark_comments_read(görev)` ile (security definer; yalnızca görevi görebilen alıcı, yalnızca başkasının yorumları; P0002). Yazan, yorumunu yalnızca karşı taraf okumadan siler. Yorum ≤ 1000 karakter. Yorum bölümü ekrana gelince (`yorumlariAc`, `src/lib/yorum/eylemler.ts`) okundu sayılır; sayfa önceden yüklenirken değil.
- İnceleme (`review_status`): bekleyen görev incelenmiş olamaz (CHECK). Öğrenci durumu değiştirirse (`track_status_change`) ya da teslimin verisi (sayılar, süre, not, neden) veya fotoğrafları değişirse (`track_submission_change`, `track_photo_change`) inceleme sonucu boşalır ve `student_activity_at` yenilenir; görev kuyruğa döner. Boş satırın açılıp silinmesi ve değişiklik olmadan kaydetmek sayılmaz; öğrencinin yorumu da sayılmaz.
- Koçun incelemesi `public.review_task(görev, sonuç, görülen_an, kopya_günü, yorum)` ile yapılır: security invoker, atomik; sonuç null = geri al. `görülen_an` ekrandaki `student_activity_at`'tir; öğrenci bu arada değiştirdiyse YK007. Diğer kodlar: YK008 (bekleyen görev), YK009 (kopya yalnızca "Tekrar et"te, bugün veya sonrası), YK010 (görevin kopyası zaten var; `repeated_from` tekil), YK012 (açılacak hafta çakışıyor), 22001, P0002, 42501. Türkçe karşılıkları `incelemeHatasi` (`src/lib/plan/durum.ts`). Kopya: sınav, ders, konu, tür, hedefler, kaynak, açıklama, fotoğraf zorunluluğu geçer; durum/inceleme/teslim/yorum geçmez. O günü içeren hafta varsa (taslak olsa da) ona eklenir, yoksa taslak hafta açılır (haftayı kendiliğinden yayınlamaz).
- Hafta başlangıç günü: yalnızca koç değiştirir (`guard_profile_update`) ve yalnızca yeni günle "bu hafta" öğrencinin hiçbir kayıtlı haftasıyla çakışmıyorsa (son haftası bugünden önce bitmişse; `limit_week_start_day_change`, YK011). Mevcut haftalar bozulmaz; plan editörü ve öğrenci sayfası bir tarihi önce onu içeren kayıtlı haftada arar (`haftaBasiBul`, `src/lib/koc/veri.ts`), yoksa şimdiki başlangıç gününe göre hesaplar. SQL karşılığı `private.week_start_for(tarih, gün)`.
- Son giriş: `profiles.last_seen_at` yalnızca `public.touch_last_seen()` ile (öğrenci ekranları açılınca, en fazla 5 dakikada bir) yazılır; API'den doğrudan değiştirilemez (42501).
- Koç paneli sayaçları `public.coach_student_stats()` (security invoker): bekleyen inceleme, okunmamış yorum, son işlem. Arşivdeki öğrenciler panelde, "Geride kalanlar"da, kuyrukta, yorum listesinde ve menü sayılarında sayılmaz.
- "Geçen haftayı kopyala" `public.copy_previous_week(öğrenci, hafta_başı, ekle)` ile yapılır: security invoker (RLS'ye tabi), atomik; hata kodları YK001 (geçen hafta boş), YK002 (hedef haftada görev var). Hedefler ve özel not kopyalanmaz.
- Yayındaki hafta, öğrenci işlem yaptıysa (bekliyor dışı durum, teslim veya öğrencinin yorumu) taslağa alınamaz: `guard_week_unpublish` trigger'ı (23514).
- Öğrencinin işaretlediği (`status <> 'bekliyor'`) veya teslimi olan görev koç tarafından silinmez (`silinebilir`, `src/lib/plan/gorev.ts`; Server Action'da denetlenir, trigger'da değil, çünkü öğrenci silinince cascade'i engellerdi). Boş teslim satırı (bkz. `private.is_empty_submission`, TS'de `teslimVarMi`) teslim sayılmaz; `guard_week_unpublish` de onu saymaz.
- Öğrenci durumu ve teslimi `public.set_task_status(görev, durum, neden, ayrıntılar jsonb)` ile kaydeder: security invoker (RLS ve görev trigger'larına tabi), atomik. `ayrıntılar` null ise yalnızca durum değişir (karttaki tek dokunuş); doluysa `solved/correct/wrong/blank/minutes/note` yazılır (eksik anahtar = boş). "Yapılamadı" nedeni `submissions.reason_if_failed`'e yazılır; "Yapılamadı"ya geçişte çözülen/doğru/yanlış/boş/süre **silinir** (ekranda gizlenip veritabanında kalan veri olmasın), not ve fotoğraflar kalır. Başka duruma geçilince neden silinir. Sonunda satırda hiçbir veri kalmadıysa (sayılar, süre, not, neden boş, fotoğraf yok) satır silinir. Silme dar bir politikayla yapılır (`private.is_empty_submission`: yalnızca öğrencinin kendi, kilitsiz, tamamen boş teslimi). Hata kodları: P0002 (görev yok/öğrencinin değil/yayında değil), 42501 (kilitli), YK003 (fotoğraf), YK004 (neden gerekli), YK006 (sayılar tutarsız), 22001 (neden > 500 / not > 1000), 22003 (soru > 1000, süre > 1440), 22023 (ayrıntı biçimi). Türkçe karşılıkları `durumHatasi` (`src/lib/plan/durum.ts`). Bilinen sınır: "Yapılamadı için neden zorunlu" ve "Yapılamadı'da sayılar silinir" kuralları yalnızca `set_task_status`'tadır; görevin durumu API'den doğrudan güncellenirse atlanabilir.
- Teslim sayıları (CHECK, her rol): D, Y veya B doluysa çözülen boş olamaz ve D + Y + B ≤ çözülen; soru ≤ 1000, süre ≤ 1440 dk, not ≤ 1000, neden ≤ 500 karakter. Form çözülen boşsa D + Y + B toplamını yazar. Kurallar `src/lib/teslim/kurallar.ts`'te de (erken uyarı); değişirse ikisi birlikte değişir.
- Fotoğraf akışı: `public.open_submission(görev)` (teslim satırını açar/döndürür) → tarayıcıdan depoya `{öğrenci}/{teslim}/{uuid}.jpg` (XHR, ilerlemeli) → `submission_photos` satırı (Server Action). Satır yalnızca depoda var olan dosyayı gösterebilir; satır açılamazsa dosya hemen silinir. Silme ters sırada: `public.delete_submission_photo(foto)` satırı siler (teslim boş kaldıysa onu da) ve yolu döndürür, sonra dosya silinir. Depo politikaları: yükleme yalnızca kendi kilitsiz teslimine ve teslimde < 10 fotoğraf varken; depodan silme yalnızca veritabanında kaydı olmayan dosya için. Bucket yalnızca JPEG, 2 MB.
- 2 gün kilidi fotoğraflarda da geçerlidir (`private.can_student_edit_submission`: `submission_photos` ve depo politikaları).
- YK005: tamamlanmış ve fotoğraf zorunlu görevin son fotoğrafı silinemez (`check_last_required_photo` trigger'ı, her rol için). Cascade silmede (öğrenci/görev silinince) üst satır görünmediği için engellemez (test edildi).
- Yetim dosyalar (depoda olup veritabanında kaydı olmayan; "Öğrenciyi sil" son süpürmede silemediyse onlar da): `public.orphan_photo_objects(süre)` yalnızca secret key ile çağrılır; `node --env-file=.env.local scripts/yetim-fotograflari-temizle.mjs` listeler, `--sil` ile siler (`--yerel`: yerel Supabase). Yayında her gün otomatik silinir: Vercel Cron (`vercel.json`, 03:00 UTC ≈ 06:00 TR, Hobby'de ±59 dk) → `/api/cron/yetim-fotograflar` (`CRON_SECRET` ile korunur, proxy dışı; iş `src/lib/teslim/yetim-temizlik.ts`'te, bir çalıştırmada en fazla 1000 dosya).
- YK003: fotoğraf zorunlu görev, teslimine fotoğraf eklenmeden "Tamamlandı"ya geçemez (`require_photo_on_complete` trigger'ı, her rol için). Yalnızca durum "tamamlandi"ya *geçerken* çalışır; koç tamamlanmış görevde zorunluluğu sonradan açabilir. Trigger adı, kilit (`guard_task_update`) önce denetlensin diye alfabetik olarak ondan sonra gelir. Tamamlayıcı kural YK005'tir (son fotoğraf silinemez).
- Platform davetle çalışır: herkese açık kayıt (signup) yerelde ve bulutta kapalıdır. Rol ve koç yalnızca `app_metadata`'dan okunur, `user_metadata`'ya asla güvenilmez.
- Auth yönetici API'si `app_metadata`'yı kullanıcı satırı açıldıktan *sonra* UPDATE ile yazar; profil bu yüzden `on_auth_user_app_metadata_changed` trigger'ıyla eşitlenir (insert trigger'ı rolü göremez).
- Hesapları yalnızca sunucu açar (`src/lib/supabase/admin.ts`, secret key). Admin istemcisi yalnızca yetki kontrolünden sonra kullanılır; mümkünse yazma koçun kendi oturumuyla (RLS altında) yapılır.
- Davet ve şifre bağlantıları `generateLink({type: "recovery"})` ile üretilir, e-posta gönderilmez: `/davet?t=<hashed_token>` (ilk şifre + KVKK) ve `/sifre-yenile?t=...`. Kod sayfa açılınca değil form gönderilince `verifyOtp` ile kullanılır (WhatsApp önizlemesi kodu tüketmesin). Yeni bağlantı eskisini geçersiz kılar; süre OTP expiry = 24 saat.
- Bu iki sayfa hesabın e-postasını salt okunur `autocomplete="username"` alanında gösterir (iPhone şifreyi e-postayla kaydetsin): `public.recovery_link_email(kod)` (yalnızca secret key; kodu harcamaz; süresi dolmuş/yenisi üretilmiş kodda null) → `baglantiEpostasi` (`src/lib/auth/baglanti-epostasi.ts`, hata olursa alan çıkmaz). E-posta **asla** `<title>`, meta etiketleri veya `<head>`'e konmaz (başlıklar sabit); sayfalar `no-store` ve `Referrer-Policy: no-referrer` (`next.config.ts`). Test: `16_davet_eposta.test.sql` ve `scripts/yayin-denetle.mjs --eposta`.
- KVKK onayı olmayan öğrenci öğrenci sayfalarına girmeden `/onay`'a yönlendirilir. Aydınlatma metni `tr.kvkk.metin`'de; değişirse `KVKK_SURUMU` (`src/lib/auth/dogrulama.ts`) da değişir (şu an "2026-12-08.1": bildirim paragrafı eklendi). Sürüm değişince daha önce onay vermiş öğrenciye yeniden sorulmaz; yeni sürüm yalnızca bundan sonraki onaylara yazılır.
- Kayıtta aydınlatma metni ve açık rıza alınır, 18 yaş altı için veli onayı alınır. Öğrenci ayrılınca verileri silinebilir olmalıdır.
- "Öğrenciyi sil" (KVKK): Profil sekmesi (`ogrenci-sil.tsx`) → `ogrenciSil` (`profil/actions.ts`). Yalnızca **arşivdeki** öğrenci ve koç öğrencinin adını yazınca (`adEslesiyor`, `src/lib/koc/ad-onayi.ts`: boşluk ve büyük/küçük harf Türkçe kurallarıyla önemsenmez, harfler gevşetilmez). Sıra: yetki kontrolü koçun oturumuyla (bu koçun öğrencisi, `role = student`, arşivde, ad tutuyor; koç kendini silemez) → ancak sonra admin istemcisi → depoda `submission-photos/{öğrenci}/` klasörünün tamamı (`klasoruSil`, `src/lib/teslim/depo-temizlik.ts`: alt klasörler dahil, 1000'lik sayfalar, 100'lük silme partileri) → `auth.admin.deleteUser` (veritabanı cascade) → klasör bir kez daha süpürülür → `public.purge_auth_audit_log(kişi, e-posta)` (Supabase Auth'un `auth.audit_log_entries`'te tuttuğu ad/e-postalı kayıtlar; yalnızca secret key, hesap hâlâ varsa 55000) → `student_deletions` kaydı (koçun oturumuyla) → `/koc?silindi=1` (`silindi-bildirimi.tsx`; adreste ad yok). Dosya silme yarıda kalırsa durulur, hesap silinmez, koç tekrar dener. Hesap silindikten sonraki adımlar hata verirse silme geri alınmaz; `?silindi=eksik` uyarısı çıkar, kalan dosyaları yetim dosya betiği toplar. `comments.author_id` `on delete cascade`'dir (önceden "no action" idi ve öğrencinin yorumu varsa hesabın silinmesini 23503 ile engelliyordu). Koç, öğrencisi varken silinemez (`profiles.coach_id`, 23503); koç hesabının silinmesi henüz yok. Kanıt: `node --env-file=.env.local scripts/ogrenci-izini-denetle.mjs <öğrenci-kimliği> [--eposta x] [--yerel]` (yalnızca okur; her tablo, giriş hesabı, giriş kayıtları (`public.auth_audit_log_count`, yalnızca secret key) ve depo; silmeden sonra hepsi 0 olmalı). Test: `15_ogrenci_sil.test.sql`.
- Bildirimler (web push, Faz 2 1. adım): anahtarlar (`NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`) yoksa bildirimler kapalıdır: hata yok, Ayarlar'da seçenek yok, sunucu göndermez. İzin penceresi yalnızca kullanıcı "Bildirimleri aç"a dokununca istenir (`src/lib/bildirim/tarayici.ts`; Ayarlar → `src/components/bildirim/bildirim.tsx`; Bugün ekranında bir kez gösterilen kart, ana ekran kartı çıkıyorsa çıkmaz; `/onay`'da seçenek yok). Abonelik `public.save_push_subscription` ile kaydedilir (security definer: aynı cihaz başka hesapta kayıtlıysa şimdiki kişiye taşınır; kişi başına en fazla 10 cihaz). Uygulama açılınca abonelik tazelenir (`aboneligiEsitle`); çıkışta önce tablodan, sonra tarayıcıdan silinir (en fazla 3 sn bekler, çıkışı engellemez).
- Gönderim yalnızca asıl işlem başarıyla bittikten sonra, `sonraBildir` (`src/lib/bildirim/gonder.ts`, Next `after()`: yanıttan sonra) ile; hatalar günlüğe yazılıp yutulur, günlüğe endpoint ve içerik yazılmaz. Alıcı ve gün kullanıcının kendi oturumuyla okunur (`src/lib/bildirim/olaylar.ts`); admin istemcisi yalnızca sonra (arşiv denetimi, olay kaydı, abonelikleri okuma, 404/410 alan aboneliği silme). Olaylar: `haftaDurumu` (yayınla) → öğrenciye "Yeni haftalık planın hazır" (`/hafta?hafta=`; hafta başına ömür boyu bir kez: `hafta_yayini:<hafta>`); `yorumYaz` koçtan → öğrenciye "Koçun bir görevine yorum yazdı" (`/gun/<gün>`), öğrenciden → koça "<Ad> bir yorum yazdı" (`/koc/inceleme/<görev>`); `incele` "Tekrar et" → öğrenciye "Bir görevin tekrar istendi" (kopya yayındaki haftadaysa onun günü, yoksa görevin günü; `tekrar:<görev>:<student_activity_at>`, yorum da yazıldıysa ayrıca yorum bildirimi yok), diğer sonuçlarda yorum yazıldıysa yorum bildirimi. Arşivdeki öğrenciye gitmez, arşivdeki öğrencinin yorumu koça bildirilmez, taslak haftadaki görev için öğrenciye gitmez. Kilit ekranına yalnızca `tr.bildirim.icerik`'teki kısa cümleler gider (yorum metni, açıklama, not, sayı yok; `bildirimIcerigi`, `src/lib/bildirim/icerik.ts`, test `icerik.test.ts`). Aynı görevdeki yorum bildirimleri telefonda tek bildirimde toplanır (`tag`). Test: `17_bildirimler.test.sql`.

### Arayüz
- **Tüm arayüz metinleri Türkçedir** ve ileride çeviri yapılabilmesi için **tek bir dosyada** toplanır. Bileşenlere metin gömülmez.
- Öğrenci tarafı mobil öncelikli tasarlanır: bir görev en fazla 3 dokunuşla tamamlanabilmelidir. Uygulama açılınca doğrudan "Bugün" ekranı gelir.
- Koç tarafı geniş ekran için tasarlanır, ama inceleme ve yorum telefonda da rahat yapılabilmelidir.
- Renk anlamları sabittir: yeşil tamamlandı, sarı kısmen, kırmızı yapılamadı/geride, gri bekliyor. Renk tek başına anlam taşımaz, yanında simge veya metin de olur.
- Karanlık mod desteklenir: Açık / Koyu / Sistem (varsayılan Sistem), üst bardaki Ayarlar menüsünden (`src/components/ayarlar-menusu.tsx`). Seçim `localStorage`'da (`tema`); `<head>`'deki `TEMA_BETIGI` (`src/lib/tema.ts`) sayfa çizilmeden `dark` sınıfını koyar (beyaz yanıp sönme yok). Renk sınıflarında her zaman `dark:` karşılığı yazılır.

### Tarih
- "Bugün" ve hafta sınırları her zaman Europe/Istanbul saatine göre hesaplanır. Haftanın başlangıç günü öğrenci bazında ayarlanır (`week_start_day`).
- Tarih hesapları yalnızca `src/lib/tarih/hafta.ts` üzerinden yapılır (tarihler saatsiz `"YYYY-MM-DD"` metni). Görünür biçim `src/lib/tarih/bicim.ts`'te. Değişiklikte `hafta.test.ts` güncellenir.
- 2 gün kilidi arayüzde `kilitliMi(tarih, bugün)` ile (`hafta.ts`, `KILIT_GUN = 2`) hesaplanır; veritabanındaki kuralla aynıdır (tarih < bugün − 2 kilitli, ileriki günler açık). Kilitli görev salt okunur gösterilir.

### Ders listesi
- `tasks.subject` serbest metindir (enum/check yok). Sabit liste `tr.dersler`'dedir (anahtar = veritabanına yazılan kod, ör. `matematik`); listede olmayan değer ekranda olduğu gibi gösterilir (`dersAdi`).
- Her sınav grubunun (TYT/AYT/YDT) başında `genel` = "Genel Deneme" vardır (ekranda "TYT · Genel Deneme"). Faz 2 deneme takibi bu kodu kullanacak; kodun adı değiştirilmez.

### Öğrenci profili
- Alan (`profiles.field`) 9. ve 10. sınıfta isteğe bağlıdır (boşsa null; alan 11. sınıfta seçilir), 11, 12 ve mezunda zorunludur. Kural tek yerde: `alanZorunluMu` / `alanDogrula` (`src/lib/koc/alan.ts`); öğrenci ekleme ve profil formları ile Server Action'ları bunu kullanır. Veritabanında kısıt yoktur.

### Varsayılan kararlar (koç aksini söyleyene kadar)
- Tek koç, ama şema çoklu koça hazır (`coach_id`).
- En fazla 50 öğrenci.
- Fotoğraf zorunluluğu görev bazında seçilir, varsayılan kapalı.
- Öğrenci geçmiş görevleri 2 gün geriye kadar işaretleyebilir, sonra kilitlenir.
- Veli erişimi Faz 3'e kadar yok.
- Fotoğraflar sınav döneminin sonuna kadar saklanır.
- Yayın adresi olarak Vercel'in ücretsiz adresi kullanılır.

## Kod yapısı ve komutlar

- Next.js **16** (App Router, `cacheComponents` açık), React 19, Tailwind 4, shadcn/ui (`base-nova` stili, Base UI tabanlı).
- Next 16 API'leri eğitim verisinden farklı olabilir: kod yazmadan önce `node_modules/next/dist/docs/` altındaki ilgili rehberi oku (bkz. AGENTS.md). Middleware'in yeni adı **Proxy**'dir (`src/proxy.ts`).
- Cache Components açık: istek anı verisi okuyan bileşenler (`cookies()`, `connection()`, `no-store` fetch) `<Suspense>` içine alınır.
- `src/lib/i18n/tr.ts`: tüm arayüz metinleri.
- `src/lib/supabase/`: `client.ts` (tarayıcı), `server.ts` (sunucu), `proxy.ts` (oturum yenileme), `env.ts`.
- `supabase/`: Supabase CLI klasörü. Migration'lar `supabase/migrations/` altına yazılır (`npx supabase ...`).
- `src/lib/auth/`: `roller.ts` (rol → ana sayfa, açık yollar), `oturum.ts` (`oturumAl`, `rolGerekli`), `eylemler.ts` (giriş/çıkış/şifre Server Action'ları), `dogrulama.ts`, `profil.ts`.
- Yönlendirme: `src/proxy.ts` iyimser yönlendirme yapar (girişsiz → `/giris`, koç → `/koc`, öğrenci → `/bugun`); asıl kontrol layout'lardaki `rolGerekli` ve RLS'dedir.
- Oturum okuyan kod `oturumAl` üzerinden gider; içinde `await connection()` vardır (Supabase `getClaims` saat kullanır, prerender'da hata verir).
- Formlar `useFormEylemi` (`src/components/form-eylemi.ts`) ile gönderilir; React'in hata sonrası formu sıfırlamasını önler.
- Koç hesabı: `node --env-file=.env.local scripts/koc-olustur.mjs` (proje klasöründe; var olan e-postaya dokunmaz). Bağlantılar isteğin adresiyle üretilir; isteğe bağlı `SITE_URL` bunu sabitler.
- Ortam değişkenleri: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY`, isteğe bağlı bildirim anahtarları `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT` (`.env.example`'a bak). `VAPID_PRIVATE_KEY` de secret key gibi yalnızca sunucuda. Secret key yalnızca sunucu kodunda (`import "server-only"`) kullanılır, asla `NEXT_PUBLIC_` ile başlamaz ve istemciye gitmez. Kullanıcıdan anahtarı sohbete yapıştırmasını isteme; `.env.local`'a kendisi girer.
- `.env.local` bulut projesini gösterebilir; o zaman `npm run dev` buluta bağlanır. Yerel Supabase ile denemek için `npm run dev:yerel` (`scripts/yerel-dev.mjs`: `supabase status`'tan yerel adres ve anahtarları alır, `.env.local`'a dokunmaz). Bulutta olmayan bir migration'ı denerken bu kullanılır.
- PWA (8. adım): bildirge `src/app/manifest.ts` (ad "YKS Koçluk", `start_url` "/" → proxy rol ana sayfasına yönlendirir, `id` "/" sabit kalmalı). Simgeler ve iPhone açılış görselleri kodla üretilir (`src/lib/pwa/simge.tsx`; `src/app/icon.tsx`, `apple-icon.tsx`, `simgeler/[ad]`, `acilis/[ad]`); logo gelince bunların yerine PNG konur. `viewport-fit=cover`: üst bar, alt menü, alttan açılan pencereler ve fotoğraf gösterici `env(safe-area-inset-*)` boşluğu bırakır; yeni sabit/alttan açılan öğe eklenirse o da bırakmalı. PWA dosyaları (`sw.js`, `manifest.webmanifest`, `cevrimdisi`, `simgeler/`, `acilis/`, `icon`, `apple-icon`) proxy dışındadır (girişsiz açılmalı).
- Service worker `public/sw.js` (adres sabit; web push abonelikleri bu kayda bağlı). `push` gelince bildirimi gösterir, `notificationclick` açık pencereyi ilgili sayfaya götürür, yoksa yeni pencere açar (yalnızca sitenin kendi yolları: `guvenliAdres`). Yalnızca yayın sürümünde ve güvenli bağlantıda (https/localhost) kaydedilir (`src/components/pwa/sw-kaydi.tsx`); `next dev`'de eski kaydı kaldırır. Sayfalar her zaman önce internetten gelir; yalnızca `/_next/static` önbellekten. Çevrimdışı görüntüleme yalnızca öğrencinin Bugün/Hafta/Gün sayfaları için: son hâl `kisisel-v1` önbelleğine yazılır (sayfa açılınca ve işaretlemeden sonra, `kopyayiKaydet`, `src/lib/pwa/onbellek.ts`); internet yoksa `<html data-cevrimdisi-kopya>` ile verilir ve sayfa salt okunurdur (`src/components/pwa/baglanti.tsx`: bant + `CevrimdisiAlan` fieldset'i). Diğer sayfalar `/cevrimdisi`'yi gösterir; koç sayfaları ve Supabase istekleri (veri, fotoğraf, imzalı bağlantılar) hiç saklanmaz. Kişisel önbellek çıkışta ve `/giris` açılınca silinir. Önbellek adı değişirse `sw.js` ve `onbellek.ts` birlikte değişir. Güncelleme: `sw.js` tarayıcıda saklanmaz (`next.config.ts` headers), yeni sürüm hemen devreye girer; `deploymentId` (Vercel) eski sürümle açık kalan sayfayı bir sonraki geçişte tam yeniler.
- Ön plana dönüş (`src/components/pwa/on-plan-yenileme.tsx`): 5 dakikadan uzun arka planda kalındıysa veya gün değiştiyse sayfa verisi yenilenir (`router.refresh`). Pencere açıksa, fotoğraf yükleniyorsa veya sayfada gönderilmemiş bir alan varsa (`src/lib/pwa/mesgul.ts`) yenilenmez, "Yenilemek için dokun" şeridi çıkar. Süren yeni bir iş eklenirse `mesgulIsaretle` ile bildirilir.
- YKS geri sayımı: `sinavaKalanGun` (`hafta.ts`) ve `geriSayim` (`src/lib/tarih/geri-sayim.ts`); tarih yoksa ve sınavdan 2 gün sonra görünmez, 1 gün kala "YKS yarın", sınav günü ve ertesi gün "Sınav zamanı". Koç panelinde "YKS tarihi" kartı tarihi arşivde olmayan tüm öğrencilere tek UPDATE ile yazar (`sinavTarihiUygula`, `src/app/koc/actions.ts`; farklı tarihi olanlar için önce sorar). Tarihi olmayan öğrencinin sayfasında "Sınav tarihi girilmemiş" rozeti.
- Ana ekrana ekleme yönergesi (iPhone/Android/Mac): `src/components/pwa/ana-ekran.tsx`. Kart öğrencinin Bugün ekranında ve koç panelinde yalnızca telefonda ve uygulama ana ekrandan açılmamışsa görünür; Ayarlar menüsünden her zaman açılır. iPhone'da ana ekran uygulaması Safari'nin oturumunu görmeyebilir: giriş sayfası ana ekrandan açıldığını anlarsa not gösterir.
- Güvenlik başlıkları `next.config.ts`'te (tüm yollar): X-Frame-Options DENY, CSP yalnızca `frame-ancestors/base-uri/object-src/form-action` (betik CSP'si yok: nonce Cache Components ile çakışır), nosniff, Referrer-Policy, Permissions-Policy, HSTS. `robots.ts` her şeyi kapatır. Denetim: `node scripts/yayin-denetle.mjs <adres> [--yerel] [--eposta deneme@...]` (başlıklar, JS dosyalarında secret key ve `VAPID_PRIVATE_KEY`, robots, cron adresi 401, davet sayfası); test `src/lib/guvenlik-basliklari.test.ts`.
- Vercel: `vercel.json` (bölge `fra1` = Supabase eu-central-1'e yakın; cron). Ortam değişkenleri: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (Sensitive), `CRON_SECRET`, `SITE_URL`, `NEXT_PUBLIC_VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY` (Sensitive), `VAPID_SUBJECT` (`https://aobkoc.vercel.app`). VAPID anahtarları `npx web-push generate-vapid-keys` ile bir kez üretilir; açık anahtar derlemeye gömülür (değişince yeniden yayın), anahtar değişirse herkes bildirimi yeniden açar.
- Komutlar: `npm run dev`, `npm run build`, `npm run lint`, `npm run typecheck`, `npm test` (Vitest, `src/**/*.test.ts`). Bir adım bitmeden önce lint, typecheck, `npm test` ve build hatasız geçmelidir.
- Koç haftalık plan: `/koc/ogrenci/[id]/plan?hafta=YYYY-MM-DD` (`src/app/koc/ogrenci/[id]/plan/`). Hafta kaydı sayfa açılınca değil, ilk kayıtta (görev, hedef, not, kopyalama) açılır. Görev kimliği tarayıcıda üretilir (iyimser arayüz ile kayıt aynı kimliği taşır).
- Koç ekranları: `/koc` (panel: "Geride kalanlar", inceleme özeti, ada göre arama, öğrenci kartları; `panel-listesi.tsx`), `/koc/inceleme?ogrenci=&gun=&sira=yeni` (kuyruk; süzgeç `src/lib/koc/kuyruk.ts`), `/koc/inceleme/[gorev]` (inceleme ekranı, önceki/sonraki, `inceleme-paneli.tsx`: Onayla / Tekrar et), `/koc/yorumlar` (okunmamış yorumlar), `/koc/ogrenci/[id]` sekmeleri (`(sekmeler)/`: Bu hafta `?hafta=`, `gecmis`, `notlar`, `profil`). Üst menü `koc-menu.tsx`. Veri okuma `src/lib/koc/veri.ts` (koçun oturumu, RLS; 1000 satır sınırı için `sayfaSayfa`). Denemeler/İstatistik sekmeleri Faz 2'de eklenecek, şimdilik gösterilmez.
- "Geride" tanımları `src/lib/plan/durum.ts`'tedir: `gorevGeride` (yapılamadı ya da günü geçmiş ve bekliyor; öğrencinin Hafta ekranındaki `gunDurumu` da bunu kullanır) ve `sonGunlerOzeti` ("Geride kalanlar": dün ve önceki gün, Tamamlandı 1, Kısmen ½, yarısından azı). Panel yüzdeleri yalnızca Tamamlandı'yı ve yalnızca yayınlanmış görevleri sayar.
- Yorumlar ortak bileşen `src/components/yorum/yorum-bolumu.tsx`; tam ekran fotoğraf `src/components/teslim/fotograf-gosterici.tsx` (koçta salt okunur galeri). İmzalı fotoğraf bağlantıları `src/lib/teslim/fotograf-veri.ts`.
- Öğrenci ekranları (`src/app/(ogrenci)/(onayli)/`): `/bugun` (bugün + kilitlenmemiş, hâlâ bekleyen geçmiş görevler), `/gun/YYYY-MM-DD` (tek gün; bugünse `/bugun`'a gider), `/hafta?hafta=YYYY-MM-DD` (öğrencinin `week_start_day`'ine göre 7 gün, gün özeti, hedefler). Alt menü: Bugün | Hafta. Veri okuma `src/lib/ogrenci/veri.ts` (koçun özel notu hiç sorgulanmaz), durum kaydı `eylemler.ts` → `set_task_status`. Görev türü simgeleri ve durum renkleri `src/components/plan/gorev-gorunumu.ts`'te (koç ve öğrenci ortak).
- Öğrenci teslimi (`src/app/(ogrenci)/(onayli)/`): kartta durum tek dokunuş; "Ayrıntı ekle" penceresi (`ayrinti-penceresi.tsx`: durum, soru alanları + canlı net, süre, not, fotoğraflar; Kaydet tek `set_task_status` çağrısı). Soru alanları soru çözümü/deneme/paragrafta, koç soru hedefi girdiyse veya kayıtlı sayı varsa açık; diğerlerinde "+ Soru sayısı ekle". Fotoğraf zorunlu görevde "Fotoğraf ekle" kartta da var; en az bir fotoğrafla "Tamamlandı" açılır. Kart yalnızca fotoğraf sayısını gösterir; önizlemeler pencerede, 10 dk'lık imzalı URL ile (`gorevFotograflari`, `src/lib/ogrenci/veri.ts`).
- Fotoğraf yükleme: `fotograf-yukleme.ts` (kuyruk: sıkıştır → `teslimAc` → `depoyaYukle` → `fotografKaydet`; geçici hatada 2 kez yeniden dener, sonra "Tekrar dene"), `src/lib/teslim/` (`sikistir.ts`, `yukle.ts`, `fotograf.ts`, `kurallar.ts`). Sıkıştırma browser-image-compression ile; worker betiği CDN'den değil `public/kutuphane/browser-image-compression.js`'ten yüklenir (proxy matcher ve ESLint dışı). Paket sürümü sabittir (2.0.2); güncellenirse dosyayı yeniden kopyalayın (`kurallar.test.ts` denetler). Fotoğraf her zaman yeniden kodlandığı için EXIF (konum) silinir. iPhone Safari HEIC'i JPEG'e çevirerek verir; tarayıcının açamadığı biçimde Türkçe hata gösterilir.
- Telefondan yerel deneme: `npm run dev:yerel -- --telefon` (Supabase adresini bilgisayarın ağ adresine çevirir, `TELEFON_ADRESI` → `next.config.ts` `allowedDevOrigins`). Telefon ve bilgisayar aynı Wi-Fi'de olmalı; üniversite ağları cihazları birbirinden yalıtabilir (o zaman telefonun erişim noktası). Http'de `crypto.randomUUID` yoktur: kimlik üretimi `yeniKimlik` (`src/lib/kimlik.ts`) ile yapılır. Aynı klasörde ikinci bir `next dev` açılmaz (Next 16). Telefonda http ile service worker çalışmaz; ana ekrana ekleme ve tam ekran yine denenebilir.
- Yayın sürümüyle yerel deneme: `npm run dev:yerel -- --uretim` (derler + `next start`, yerel Supabase). Service worker ve çevrimdışı görüntüleme bilgisayarda (http://localhost:3000) bununla denenir; kod değişince komut yeniden çalıştırılır.
- Supabase CLI (v3): `db push`, `migration list` gibi komutlar **varsayılan olarak yerel** veritabanını hedefler; bulut için `--remote` gerekir. Proje bağlı (`qwlxrsdtkzpcbsegsbmy`, bağlantı bilgisi `supabase/.temp`'te, Git dışı). Buluta yazan komutlar (ör. `db push --remote`) ajan modunda kullanıcının açık onayı olmadan çalışmaz: önce `--dry-run` ile ne gideceğini göster, onay al, sonra `--yes` ile çalıştır. Komutlar proje klasöründe çalıştırılmalıdır.
- Yeni migration: `npx supabase migration new <ad>`, yerelde `npx supabase db reset`, ardından tipler: `npx supabase gen types typescript --local > src/lib/supabase/database.types.ts`.
- RLS testleri: `supabase/tests/database/*.test.sql` (pgTAP). Yerel Supabase (Docker) açıkken `npx supabase test db` ile **argümansız** çalıştırılır. Tek dosya yolu verilirse ortak veri dosyası (`supabase/tests/fixtures/veri.psql`, `\ir` ile yüklenir) konteynere aktarılmaz ve test kırılır. Şema veya yetki değişikliğinde testler güncellenir ve geçmelidir.

## Yol haritası (Faz 1)

Her adım ayrı bir oturumda, sırayla yapılır ve sonraki adıma geçmeden test edilir. Kod yazmadan önce plan kullanıcıya kısaca gösterilir ve onay beklenir. Adım bitince lint/typecheck/build/`supabase test db` çalıştırılır, kullanıcı uygulamayı dener, onay verirse commit atılır. Kullanıcı teknik değildir: açıklamalar Türkçe, sade ve adım adım olmalı; terminal komutlarında hangi klasörde çalıştırılacağı belirtilmelidir.

Git: özel GitHub deposu (`origin/main`). Her commit'ten sonra `git push` yapılır.

Durum: Faz 1 tamamlandı (1.–9. adımlar, 8b ve 9a ara adımları). Pilot 17 Kasım 2026'dan beri sorunsuz sürüyor; 9. adım bu yüzden "bitti" sayıldı (8 Aralık 2026). Tüm migration'lar buluta gönderildi (son gönderilen 9. adımın `davet_eposta`'sı, yerel ve bulut 11/11 eşit). 6. adımda fotoğraf yükleme bilgisayarda telefon boyutunda denendi (4032×3024, 2,1 MB → 1600×1200, 252 kB); gerçek telefonda kameradan yükleme 9. adımda Vercel'de denendi.
Faz 2 1. adım (Bildirimler I) kodu yazıldı ve yerelde denendi; migration `bildirimler` buluta gönderildi (yerel ve bulut 12/12 eşit).
8b. ara adım "Öğrenciyi sil" (KVKK) tamamlandı ve migration'ı (`ogrenci_silme`) buluta gönderildi. Bulutta `purge_auth_audit_log` ve `auth_audit_log_count` var olmayan bir kimlikle denendi: yetki hatası yok (`auth.audit_log_entries`'ten silme yetkisi var). Supabase panelinde Authentication → Audit Logs → "Write audit logs to the database" kapatılırsa bu kayıtlar veritabanına hiç yazılmaz (yalnızca paneldeki günlüklerde, sınırlı süre); yerel `config.toml`'da bunun bir ayarı yok (CLI 3.2.0). Kullanıcı 9. adımda kapatmaya karar verdi (aşağıdaki "Bekleyen (9. adım)").
9. adım (güvenlik başlıkları, günlük cron, davet formunda e-posta, `yayin-denetle.mjs`, Vercel'e yayın, pilot) tamamlandı.
Yayın (9. adım): https://aobkoc.vercel.app (Vercel Hobby, proje `aobkoc`, bölge fra1, her `git push` otomatik yayın). Vercel ortam değişkenleri girildi (`SITE_URL` ve `CRON_SECRET` yalnızca Production). Supabase: Site URL ve Redirect URL (`https://aobkoc.vercel.app/**`) girildi; audit log'ların veritabanına yazılması kapalı; kayıt kapalı. Cron Vercel'den elle çalıştırıldı (0 bulundu). Pilot öncesi buluttaki deneme öğrencisi "Öğrenciyi sil" ile silindi (izi 0); koç hesabı gerçek hesap olarak kaldı.
9a. ara adım (pilot düzeltmeleri, migration yok): alan 9–10. sınıfta isteğe bağlı; ders listesine "Genel Deneme" (`genel`) eklendi.
Bekleyen: **"Şifremi unuttum" pilotta çalışmıyor.** Supabase, özel SMTP olmadan e-posta şablonunu düzenletmiyor; varsayılan şablonun bağlantısı (`{{ .ConfirmationURL }}`) bizim `/sifre-yenile?t=` akışımızla uyumlu değil, varsayılan e-posta da yalnızca proje ekibine gider. Şifresini unutan öğrenciye koç "Yeni bağlantı üret" ile bağlantı gönderir. Öğrenci sayısı artınca: özel SMTP (ör. Resend) kurulacak (Authentication → Emails → SMTP Settings), ardından "Reset Password" şablonuna konu "YKS Koçluk: şifre yenileme" ve `supabase/templates/sifre-yenileme.html` girilecek, "Şifremi unuttum" uçtan uca denenecek. Vercel'de Skew Protection açılırsa (Pro) `deploymentId` için `VERCEL_DEPLOYMENT_ID` kullanılır (`next.config.ts`).

1. Proje kurulumu: Next.js, Tailwind, shadcn/ui, Supabase bağlantısı, Git. *Bitti: boş uygulama yerelde açılıyor.*
2. Veritabanı şeması ve RLS (migration). *Bitti: öğrenci başka öğrencinin verisini çekemiyor (test edildi).*
3. Giriş, roller, koçun öğrenci ekleyip davet bağlantısı üretmesi. *Bitti: davetle gelen öğrenci şifre belirleyip giriş yapabiliyor.*
4. Haftalık plan editörü (görev ekle/düzenle/kopyala, yayınla). *Bitti: koç bir haftayı 5 dakikada planlayabiliyor.*
5. Öğrenci "Bugün" ve "Hafta" ekranları. *Bitti: yayınlanan plan doğru günlerde görünüyor.*
6. Teslim formu ve fotoğraf yükleme. *Bitti: telefondan çekilen fotoğraf sıkıştırılıp yükleniyor.*
7. Koç paneli, teslim inceleme, yorumlar. *Bitti: koç tüm öğrencileri ve bekleyen teslimleri görüyor.*
8. PWA, YKS geri sayımı, karanlık mod. *Bitti: telefonda ana ekrana eklenip tam ekran açılıyor.*
9. Vercel'e yayın ve 1–2 öğrenciyle pilot. *Bitti: bir hafta gerçek kullanım sorunsuz.*

## Yol haritası (Faz 2)

Faz 2, pilot bitip 9. adım "bitti" sayılınca başlar. Kurallar Faz 1 ile aynı: her adım ayrı oturumda, önce plan ve onay; adım bitince lint/typecheck/test/build/`supabase test db`; kullanıcı dener, onaylarsa commit ve push. Buluta migration yalnızca kullanıcının açık onayıyla gönderilir (önce `--dry-run`).

Karar (17 Kasım 2026): platform yalnızca YKS için değil; okul desteği alan öğrenciler de olacak.

1. Bildirimler I: web push altyapısı (VAPID, `push_subscriptions`, `public/sw.js`'te `push`/`notificationclick`, Ayarlar menüsünde Aç/Kapat) ve anlık bildirimler: öğrenciye "plan yayınlandı", "koç yorum yazdı", "tekrar istendi"; koça "öğrenci yorum yazdı". iPhone'da yalnızca ana ekrana eklenmiş uygulamada çalışır. (Bu adım.)
2. Bildirimler II: zamanlanmış bildirimler. Öğrenciye akşam (~20:00) bekleyen görevi varsa hatırlatma; koça sabah özeti (bekleyen inceleme, okunmamış yorum, geride kalan öğrenci sayısı); pazar akşamı koça "gelecek haftası yayınlanmamış öğrenciler". Vercel Cron, `CRON_SECRET` ile; Hobby planda her iş günde bir kez ve ±59 dk sapmalı çalışır.
3. Öğrenci türü: `profiles`'a tür (YKS hazırlık / okul desteği). Var olan öğrenciler YKS sayılır. Okul desteği öğrencisinde YKS geri sayımı ve "Sınav tarihi girilmemiş" rozeti yalnızca gizlenir (yerine yazılıyla ilgili bir şey gelmez), koç panelindeki "YKS tarihi" kartı onlara yazmaz. Görevde TYT/AYT yerine sınıf düzeyiyle okul dersleri gelir (ör. "10. sınıf · Matematik"). Dikkat: öğrenci sınıf atlayınca eski görevlerin etiketi değişmemeli, yani düzey görevde saklanmalı. Planda kararlaştırılacaklar: YKS öğrencisi okul derslerini de görebilir mi; uygulama adı ("YKS Koçluk") ve KVKK aydınlatma metninin amaç ve saklama süresi kısmı okul öğrencisi için nasıl değişir (metin değişirse `KVKK_SURUMU` da değişir).
4. Şablonlar: görev ve hafta şablonları (`templates`).
5. Deneme takibi: `mock_exams`; ders ders D/Y/B ve net. 9a'daki "Genel Deneme" görevinden (`subject = 'genel'`) deneme kaydına geçiş. Öğrenci sayfasında "Denemeler" sekmesi.
6. İstatistikler: net grafiği, haftalık tamamlama oranı, derse göre soru sayısı. "İstatistik" sekmesi.
7. Genel mesajlaşma: görevden bağımsız koç ↔ öğrenci yazışması. Yorumlardaki kurallar (okundu işareti, düzenleme yok, RLS) örnek alınır. Yeni mesajda bildirim gider.
8. Haftalık özet ve seri: uygulama içinde; pazar günü bildirimle duyurulur. E-postayla gönderilecekse özel SMTP gerekir.
9. Günlük ruh hali / enerji kaydı (`daily_checkins`).
10. Yanlış defteri: fotoğraflı; depolama kotası gözetilir.
11. Pomodoro: sayaç, süreyi teslime yazar.
12. KVKK yeniden onay düzeneği: aydınlatma metninin yeni sürümünü daha önce onay vermiş öğrencilere de sorabilmek (şu an sorulmuyor). Ayrıca "Verilerimi indir": öğrenci kendi verilerini (profil, plan, görevler, teslimler, yorumlar, fotoğraflar) dışa aktarır (KVKK erişim hakkı).
13. Çalışma grubu ve deneme sıralaması: koç öğrencilerinden grup kurar; katılım isteğe bağlı, takma adla, 18 yaş altında veli onayıyla. 5. ve 12. adımlardan sonra; Faz 2'nin sonu ya da Faz 3.

Şimdilik yapılmayacak: yazılı takvimi (okul desteği öğrencisinin yazılı tarihleri ve geri sayımı).

Araya girecek işler:
- Özel SMTP (ör. Resend): öğrenci sayısı artınca. "Şifremi unuttum"u çalıştırır, haftalık özet e-postasına da gerekir.
- YKS / okul yılı sonu silme hatırlatıcısı: KVKK metni, dönem bitince verinin silineceğini söylüyor; Haziran'dan önce koç paneline uyarı eklenir.
- Ticari kullanım: Vercel Pro gerekir; Supabase Pro (yedekleme) önerilir. İş kararı.

Faz 3: konu takip haritası, veli erişimi, mobil mağaza uygulaması, kitap ilerlemesi, yapay zekâ özeti.
