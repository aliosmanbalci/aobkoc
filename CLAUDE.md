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
| `profiles` | id (= auth.users.id), role (coach/student/parent), full_name, phone, coach_id, grade, field (SAY/EA/SOZ/DIL), target, week_start_day (1=Pzt…7=Paz), exam_date, archived | Auth trigger'ı açar |
| `weeks` | student_id, start_date, status (draft/published), goals | (student_id, start_date) tekil |
| `week_coach_notes` | week_id (tekil), body | Koçun özel notu; öğrenci için hiçbir politika yok |
| `tasks` | week_id, student_id, date, exam (TYT/AYT/YDT), subject, topic, type, target_questions, target_minutes, resource, description, photo_required, sort_order, status, review_status | Planın her satırı |
| `submissions` | task_id (tekil), solved, correct, wrong, blank, minutes, note, reason_if_failed, net (otomatik), submitted_at | Görev başına bir teslim |
| `submission_photos` | submission_id, storage_path, width, height | Özel (private) bucket |
| `comments` | task_id, author_id, body, read_at | Görev altındaki yazışma |
| `consents` | user_id, version, explicit_consent, is_minor, parent_consent | KVKK onay kaydı; yalnızca kişi kendi adına ekler, kimse değiştiremez/silemez |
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
- `comments.read_at`'i yorumun alıcısı RLS ile güncelleyemez; 7. adımda security definer bir RPC gerekir.
- "Geçen haftayı kopyala" `public.copy_previous_week(öğrenci, hafta_başı, ekle)` ile yapılır: security invoker (RLS'ye tabi), atomik; hata kodları YK001 (geçen hafta boş), YK002 (hedef haftada görev var). Hedefler ve özel not kopyalanmaz.
- Yayındaki hafta, öğrenci işlem yaptıysa (bekliyor dışı durum, teslim veya öğrencinin yorumu) taslağa alınamaz: `guard_week_unpublish` trigger'ı (23514).
- Öğrencinin işaretlediği (`status <> 'bekliyor'`) veya teslimi olan görev koç tarafından silinmez (`silinebilir`, `src/lib/plan/gorev.ts`; Server Action'da denetlenir, trigger'da değil, çünkü öğrenci silinince cascade'i engellerdi).
- Öğrenci durumu `public.set_task_status(görev, durum, neden)` ile işaretler: security invoker (RLS ve görev trigger'larına tabi), atomik. "Yapılamadı" nedeni `submissions.reason_if_failed`'e yazılır (satır yoksa açılır). Başka duruma geçilince neden silinir; satırda başka veri yoksa (sayılar, süre, not boş, fotoğraf yok) satır tamamen silinir: boş satır koçun silmesini ve taslağa almasını engellemesin. Silme, dar bir politikayla yapılır (`private.is_empty_submission`: yalnızca öğrencinin kendi, kilitsiz, tamamen boş teslimi). Hata kodları: P0002 (görev yok/öğrencinin değil/yayında değil), 42501 (kilitli), YK003 (fotoğraf), YK004 (neden gerekli), 22001 (neden > 500 karakter). Türkçe karşılıkları `durumHatasi` (`src/lib/plan/durum.ts`). Bilinen sınır: "Yapılamadı için neden zorunlu" kuralı yalnızca `set_task_status`'tadır; görevin durumu API'den doğrudan güncellenirse nedensiz "Yapılamadı" yazılabilir.
- YK003: fotoğraf zorunlu görev, teslimine fotoğraf eklenmeden "Tamamlandı"ya geçemez (`require_photo_on_complete` trigger'ı, her rol için). Yalnızca durum "tamamlandi"ya *geçerken* çalışır; koç tamamlanmış görevde zorunluluğu sonradan açabilir. Trigger adı, kilit (`guard_task_update`) önce denetlensin diye alfabetik olarak ondan sonra gelir. 6. adımda: tamamlanmış görevin son fotoğrafının silinmesi ayrıca engellenecek.
- Platform davetle çalışır: herkese açık kayıt (signup) yerelde ve bulutta kapalıdır. Rol ve koç yalnızca `app_metadata`'dan okunur, `user_metadata`'ya asla güvenilmez.
- Auth yönetici API'si `app_metadata`'yı kullanıcı satırı açıldıktan *sonra* UPDATE ile yazar; profil bu yüzden `on_auth_user_app_metadata_changed` trigger'ıyla eşitlenir (insert trigger'ı rolü göremez).
- Hesapları yalnızca sunucu açar (`src/lib/supabase/admin.ts`, secret key). Admin istemcisi yalnızca yetki kontrolünden sonra kullanılır; mümkünse yazma koçun kendi oturumuyla (RLS altında) yapılır.
- Davet ve şifre bağlantıları `generateLink({type: "recovery"})` ile üretilir, e-posta gönderilmez: `/davet?t=<hashed_token>` (ilk şifre + KVKK) ve `/sifre-yenile?t=...`. Kod sayfa açılınca değil form gönderilince `verifyOtp` ile kullanılır (WhatsApp önizlemesi kodu tüketmesin). Yeni bağlantı eskisini geçersiz kılar; süre OTP expiry = 24 saat.
- KVKK onayı olmayan öğrenci öğrenci sayfalarına girmeden `/onay`'a yönlendirilir. Aydınlatma metni `tr.kvkk.metin`'de; değişirse `KVKK_SURUMU` (`src/lib/auth/dogrulama.ts`) da değişir.
- Kayıtta aydınlatma metni ve açık rıza alınır, 18 yaş altı için veli onayı alınır. Öğrenci ayrılınca verileri silinebilir olmalıdır.

### Arayüz
- **Tüm arayüz metinleri Türkçedir** ve ileride çeviri yapılabilmesi için **tek bir dosyada** toplanır. Bileşenlere metin gömülmez.
- Öğrenci tarafı mobil öncelikli tasarlanır: bir görev en fazla 3 dokunuşla tamamlanabilmelidir. Uygulama açılınca doğrudan "Bugün" ekranı gelir.
- Koç tarafı geniş ekran için tasarlanır, ama inceleme ve yorum telefonda da rahat yapılabilmelidir.
- Renk anlamları sabittir: yeşil tamamlandı, sarı kısmen, kırmızı yapılamadı/geride, gri bekliyor. Renk tek başına anlam taşımaz, yanında simge veya metin de olur.
- Karanlık mod desteklenir.

### Tarih
- "Bugün" ve hafta sınırları her zaman Europe/Istanbul saatine göre hesaplanır. Haftanın başlangıç günü öğrenci bazında ayarlanır (`week_start_day`).
- Tarih hesapları yalnızca `src/lib/tarih/hafta.ts` üzerinden yapılır (tarihler saatsiz `"YYYY-MM-DD"` metni). Görünür biçim `src/lib/tarih/bicim.ts`'te. Değişiklikte `hafta.test.ts` güncellenir.
- 2 gün kilidi arayüzde `kilitliMi(tarih, bugün)` ile (`hafta.ts`, `KILIT_GUN = 2`) hesaplanır; veritabanındaki kuralla aynıdır (tarih < bugün − 2 kilitli, ileriki günler açık). Kilitli görev salt okunur gösterilir.

### Ders listesi
- `tasks.subject` serbest metindir (enum/check yok). Sabit liste `tr.dersler`'dedir (anahtar = veritabanına yazılan kod, ör. `matematik`); listede olmayan değer ekranda olduğu gibi gösterilir (`dersAdi`).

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
- Ortam değişkenleri: `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `SUPABASE_SECRET_KEY` (`.env.example`'a bak). Secret key yalnızca sunucu kodunda (`import "server-only"`) kullanılır, asla `NEXT_PUBLIC_` ile başlamaz ve istemciye gitmez. Kullanıcıdan anahtarı sohbete yapıştırmasını isteme; `.env.local`'a kendisi girer.
- `.env.local` bulut projesini gösterebilir; o zaman `npm run dev` buluta bağlanır. Yerel Supabase ile denemek için `npm run dev:yerel` (`scripts/yerel-dev.mjs`: `supabase status`'tan yerel adres ve anahtarları alır, `.env.local`'a dokunmaz). Bulutta olmayan bir migration'ı denerken bu kullanılır.
- Komutlar: `npm run dev`, `npm run build`, `npm run lint`, `npm run typecheck`, `npm test` (Vitest, `src/**/*.test.ts`). Bir adım bitmeden önce lint, typecheck, `npm test` ve build hatasız geçmelidir.
- Koç haftalık plan: `/koc/ogrenci/[id]/plan?hafta=YYYY-MM-DD` (`src/app/koc/ogrenci/[id]/plan/`). Hafta kaydı sayfa açılınca değil, ilk kayıtta (görev, hedef, not, kopyalama) açılır. Görev kimliği tarayıcıda üretilir (iyimser arayüz ile kayıt aynı kimliği taşır).
- Öğrenci ekranları (`src/app/(ogrenci)/(onayli)/`): `/bugun` (bugün + kilitlenmemiş, hâlâ bekleyen geçmiş görevler), `/gun/YYYY-MM-DD` (tek gün; bugünse `/bugun`'a gider), `/hafta?hafta=YYYY-MM-DD` (öğrencinin `week_start_day`'ine göre 7 gün, gün özeti, hedefler). Alt menü: Bugün | Hafta. Veri okuma `src/lib/ogrenci/veri.ts` (koçun özel notu hiç sorgulanmaz), durum kaydı `eylemler.ts` → `set_task_status`. Görev türü simgeleri ve durum renkleri `src/components/plan/gorev-gorunumu.ts`'te (koç ve öğrenci ortak).
- Supabase CLI (v3): `db push`, `migration list` gibi komutlar **varsayılan olarak yerel** veritabanını hedefler; bulut için `--remote` gerekir. Proje bağlı (`qwlxrsdtkzpcbsegsbmy`, bağlantı bilgisi `supabase/.temp`'te, Git dışı). Buluta yazan komutlar (ör. `db push --remote`) ajan modunda kullanıcının açık onayı olmadan çalışmaz: önce `--dry-run` ile ne gideceğini göster, onay al, sonra `--yes` ile çalıştır. Komutlar proje klasöründe çalıştırılmalıdır.
- Yeni migration: `npx supabase migration new <ad>`, yerelde `npx supabase db reset`, ardından tipler: `npx supabase gen types typescript --local > src/lib/supabase/database.types.ts`.
- RLS testleri: `supabase/tests/database/*.test.sql` (pgTAP). Yerel Supabase (Docker) açıkken `npx supabase test db` ile **argümansız** çalıştırılır. Tek dosya yolu verilirse ortak veri dosyası (`supabase/tests/fixtures/veri.psql`, `\ir` ile yüklenir) konteynere aktarılmaz ve test kırılır. Şema veya yetki değişikliğinde testler güncellenir ve geçmelidir.

## Yol haritası (Faz 1)

Her adım ayrı bir oturumda, sırayla yapılır ve sonraki adıma geçmeden test edilir. Kod yazmadan önce plan kullanıcıya kısaca gösterilir ve onay beklenir. Adım bitince lint/typecheck/build/`supabase test db` çalıştırılır, kullanıcı uygulamayı dener, onay verirse commit atılır. Kullanıcı teknik değildir: açıklamalar Türkçe, sade ve adım adım olmalı; terminal komutlarında hangi klasörde çalıştırılacağı belirtilmelidir.

Durum: 1.–5. adımlar tamamlandı. 1.–4. adımların migration'ları buluta gönderildi; 5. adımın `20261117030905_gorev_durumu.sql` migration'ı henüz buluta gönderilmedi.
Bekleyen (9. adım): bulutta "Reset Password" e-posta şablonu (`supabase/templates/sifre-yenileme.html`) ve özel SMTP ayarlanmadı; o zamana kadar bulutta "Şifremi unuttum" e-postası çalışmaz, koç "Yeni bağlantı üret" kullanır. Site URL / Redirect URL'lere Vercel adresi eklenecek.

1. Proje kurulumu: Next.js, Tailwind, shadcn/ui, Supabase bağlantısı, Git. *Bitti: boş uygulama yerelde açılıyor.*
2. Veritabanı şeması ve RLS (migration). *Bitti: öğrenci başka öğrencinin verisini çekemiyor (test edildi).*
3. Giriş, roller, koçun öğrenci ekleyip davet bağlantısı üretmesi. *Bitti: davetle gelen öğrenci şifre belirleyip giriş yapabiliyor.*
4. Haftalık plan editörü (görev ekle/düzenle/kopyala, yayınla). *Bitti: koç bir haftayı 5 dakikada planlayabiliyor.*
5. Öğrenci "Bugün" ve "Hafta" ekranları. *Bitti: yayınlanan plan doğru günlerde görünüyor.*
6. Teslim formu ve fotoğraf yükleme. *Bitti: telefondan çekilen fotoğraf sıkıştırılıp yükleniyor.*
7. Koç paneli, teslim inceleme, yorumlar. *Bitti: koç tüm öğrencileri ve bekleyen teslimleri görüyor.*
8. PWA, YKS geri sayımı, karanlık mod. *Bitti: telefonda ana ekrana eklenip tam ekran açılıyor.*
9. Vercel'e yayın ve 1–2 öğrenciyle pilot. *Bitti: bir hafta gerçek kullanım sorunsuz.*

Faz 2: şablonlar, deneme takibi, istatistikler, bildirimler, haftalık özet, seri, ruh hali kaydı, yanlış defteri, pomodoro.
Faz 3: konu takip haritası, veli erişimi, mobil mağaza uygulaması, kitap ilerlemesi, yapay zekâ özeti.
