-- 7. adım: koçun incelemesi (review_task), inceleme sonucunun kendiliğinden boşalması, panel sayaçları
begin;
\ir ../fixtures/veri.psql
select no_plan();

-- ===========================================================================
-- Şema
-- ===========================================================================
select has_column('public', 'tasks', 'student_activity_at', 'tasks.student_activity_at var');
select has_column('public', 'tasks', 'repeated_from', 'tasks.repeated_from var');
select has_function('public', 'review_task', array['uuid', 'review_status', 'timestamp with time zone', 'date', 'text'],
  'review_task fonksiyonu var');
select is(
  (select prosecdef from pg_proc where oid = 'public.review_task(uuid, public.review_status, timestamptz, date, text)'::regprocedure),
  false, 'review_task security invoker (RLS''ye tabi)');
select is(has_function_privilege('anon', 'public.review_task(uuid, public.review_status, timestamptz, date, text)', 'execute'),
  false, 'anon review_task çalıştıramaz');
select is(has_function_privilege('anon', 'public.coach_student_stats()', 'execute'), false, 'anon coach_student_stats çalıştıramaz');
select is((select prosecdef from pg_proc where oid = 'public.coach_student_stats()'::regprocedure), false,
  'coach_student_stats security invoker');

-- Bekleyen görev incelenmiş olamaz (her rol için)
select throws_ok(format('update public.tasks set review_status = %L where id = %L', 'onaylandi', tests.id('gorevB')),
  '23514', null, 'bekleyen görevde inceleme sonucu olamaz');

-- ===========================================================================
-- Öğrenci işaretler → son işlem zamanı yazılır
-- ===========================================================================
select tests.giris('ogrenciA');
select lives_ok(format('select public.set_task_status(%L, %L)', tests.id('gorevA_bugun'), 'tamamlandi'),
  'öğrenci görevini tamamlandı yapar');
select tests.cikis();
select isnt((select student_activity_at from public.tasks where id = tests.id('gorevA_bugun')), null,
  'durum değişince son işlem zamanı yazıldı');

-- ===========================================================================
-- review_task yetkileri
-- ===========================================================================
select tests.giris('ogrenciA');
select throws_ok(format('select public.review_task(%L, %L, %L)', tests.id('gorevA_bugun'), 'onaylandi',
    (select student_activity_at from public.tasks where id = tests.id('gorevA_bugun'))),
  '42501', null, 'öğrenci kendi görevini onaylayamaz');
select throws_ok(format('update public.tasks set review_status = %L where id = %L', 'onaylandi', tests.id('gorevA_bugun')),
  '42501', null, 'öğrenci review_status''u doğrudan değiştiremez');
select tests.giris('koc2');
select throws_ok(format('select public.review_task(%L, %L, now())', tests.id('gorevA_bugun'), 'onaylandi'),
  'P0002', null, 'başka koç bu görevi göremez ve inceleyemez');
select tests.giris('veli');
select throws_ok(format('select public.review_task(%L, %L, now())', tests.id('gorevA_bugun'), 'onaylandi'),
  'P0002', null, 'veli inceleyemez');

-- ===========================================================================
-- Onayla
-- ===========================================================================
select tests.giris('koc1');
select throws_ok(format('select public.review_task(%L, %L, now())', tests.id('gorevA_2gun'), 'onaylandi'),
  'YK008', null, 'işaretlenmemiş görev incelenemez');
select throws_ok(format('select public.review_task(%L, %L, %L)', tests.id('gorevA_bugun'), 'onaylandi', '2000-01-01'),
  'YK007', null, 'koçun gördüğü hâl eskiyse onay reddedilir');
select throws_ok(format('select public.review_task(%L, %L, null)', tests.id('gorevA_bugun'), 'onaylandi'),
  'YK007', null, 'görülen an verilmezse onay reddedilir');
select lives_ok(format('select public.review_task(%L, %L, %L, null, %L)', tests.id('gorevA_bugun'), 'onaylandi',
    (select student_activity_at from public.tasks where id = tests.id('gorevA_bugun')), '  Harika iş  '),
  'koç güncel hâli onaylar ve yorum ekler');
select is((select review_status::text from public.tasks where id = tests.id('gorevA_bugun')), 'onaylandi', 'görev onaylandı');
select is((select count(*) from public.comments where task_id = tests.id('gorevA_bugun') and author_id = tests.id('koc1') and body = 'Harika iş'),
  1::bigint, 'yorum koçun adına (boşlukları kırpılarak) eklendi');
select throws_ok(format('select public.review_task(%L, %L, %L, null, %L)', tests.id('gorevA_bugun'), 'onaylandi',
    (select student_activity_at from public.tasks where id = tests.id('gorevA_bugun')), repeat('a', 1001)),
  '22001', null, '1000 karakterden uzun yorum reddedilir');

-- ===========================================================================
-- Öğrenci sonradan değiştirirse inceleme boşalır
-- ===========================================================================

-- Değişiklik olmadan kaydetmek (aynı sayılar) inceleme sonucunu bozmaz.
select tests.giris('ogrenciA');
select lives_ok(format('select public.set_task_status(%L, %L, null, %L)', tests.id('gorevA_bugun'), 'tamamlandi',
    '{"solved": 60, "correct": 10, "wrong": 4, "blank": 46, "minutes": 90, "note": "A notu"}'),
  'öğrenci aynı ayrıntılarla yeniden kaydeder');
select tests.cikis();
select is((select review_status::text from public.tasks where id = tests.id('gorevA_bugun')), 'onaylandi',
  'değişiklik olmadan kaydetmek onayı bozmaz');

-- Sayı değişirse
select tests.giris('ogrenciA');
select lives_ok(format('select public.set_task_status(%L, %L, null, %L)', tests.id('gorevA_bugun'), 'tamamlandi',
    '{"solved": 60, "correct": 12, "wrong": 4, "blank": 44, "minutes": 90, "note": "A notu"}'),
  'öğrenci doğru sayısını değiştirir');
select tests.cikis();
select is((select review_status from public.tasks where id = tests.id('gorevA_bugun')), null,
  'teslim değişince inceleme sonucu boşaldı (görev kuyruğa döndü)');

-- Durum değişirse
select tests.cikis();
update public.tasks set review_status = 'onaylandi' where id = tests.id('gorevA_bugun');
select tests.giris('ogrenciA');
select lives_ok(format('select public.set_task_status(%L, %L)', tests.id('gorevA_bugun'), 'kismen'), 'öğrenci durumu değiştirir');
select tests.cikis();
select is((select review_status from public.tasks where id = tests.id('gorevA_bugun')), null, 'durum değişince inceleme boşaldı');

-- Fotoğraf silinirse
update public.tasks set review_status = 'onaylandi' where id = tests.id('gorevA_bugun');
select tests.giris('ogrenciA');
select lives_ok(format('select public.delete_submission_photo(%L)', tests.id('fotoA')), 'öğrenci fotoğraf siler');
select tests.cikis();
select is((select review_status from public.tasks where id = tests.id('gorevA_bugun')), null, 'fotoğraf silinince inceleme boşaldı');

-- Bekliyor'a dönünce inceleme boşalır (kural ihlal edilmez)
update public.tasks set review_status = 'tekrar_et' where id = tests.id('gorevA_bugun');
select tests.giris('ogrenciA');
select lives_ok(format('select public.set_task_status(%L, %L)', tests.id('gorevA_bugun'), 'bekliyor'),
  'incelenmiş görev bekliyor''a döndürülebilir');
select tests.cikis();
select is((select review_status from public.tasks where id = tests.id('gorevA_bugun')), null, 'bekliyor''a dönünce inceleme boşaldı');

-- Öğrencinin yorumu görevi kuyruğa döndürmez
select tests.giris('ogrenciA');
select lives_ok(format('select public.set_task_status(%L, %L)', tests.id('gorevA_bugun'), 'tamamlandi'), 'yeniden tamamlandı');
select tests.giris('koc1');
select lives_ok(format('select public.review_task(%L, %L, %L)', tests.id('gorevA_bugun'), 'onaylandi',
    (select student_activity_at from public.tasks where id = tests.id('gorevA_bugun'))), 'koç yeniden onaylar');
select tests.giris('ogrenciA');
select lives_ok(format('insert into public.comments (task_id, body) values (%L, %L)', tests.id('gorevA_bugun'), 'Teşekkürler'),
  'öğrenci teşekkür yazar');
select tests.cikis();
select is((select review_status::text from public.tasks where id = tests.id('gorevA_bugun')), 'onaylandi',
  'öğrencinin yorumu onayı bozmaz');

-- Geri al: görülen an denetlenmez
select tests.giris('koc1');
select lives_ok(format('select public.review_task(%L, null)', tests.id('gorevA_bugun')), 'koç incelemeyi geri alır');
select tests.cikis();
select is((select review_status from public.tasks where id = tests.id('gorevA_bugun')), null, 'geri alınan görev kuyruğa döndü');

-- ===========================================================================
-- Tekrar et ve kopya
-- ===========================================================================
-- gorevA_2gun: yapılamadı (yayındaki haftaA), fotoğraf zorunlu ve hedefli
update public.tasks set photo_required = true, target_minutes = 40, resource = 'X Yayınları', topic = 'Paragraf'
  where id = tests.id('gorevA_2gun');
select tests.giris('ogrenciA');
select lives_ok(format('select public.set_task_status(%L, %L, %L)', tests.id('gorevA_2gun'), 'yapilamadi', 'Zaman yetmedi'),
  'öğrenci yapılamadı işaretler');
select tests.giris('koc1');
select throws_ok(format('select public.review_task(%L, %L, %L, %L)', tests.id('gorevA_2gun'), 'onaylandi',
    (select student_activity_at from public.tasks where id = tests.id('gorevA_2gun')), tests.bugun() + 1),
  'YK009', null, 'onayda kopya yapılamaz');
select throws_ok(format('select public.review_task(%L, %L, %L, %L)', tests.id('gorevA_2gun'), 'tekrar_et',
    (select student_activity_at from public.tasks where id = tests.id('gorevA_2gun')), tests.bugun() - 1),
  'YK009', null, 'geçmiş bir güne kopya yapılamaz');

-- Yayındaki haftaya (yarın, haftaA içinde)
select lives_ok(format('select public.review_task(%L, %L, %L, %L)', tests.id('gorevA_2gun'), 'tekrar_et',
    (select student_activity_at from public.tasks where id = tests.id('gorevA_2gun')), tests.bugun() + 1),
  'koç tekrar et der ve yarına kopyalar');
select is((select review_status::text from public.tasks where id = tests.id('gorevA_2gun')), 'tekrar_et', 'asıl görev: tekrar et');
select is(
  (select row(week_id, date, exam::text, subject, topic, type::text, target_questions, target_minutes, resource, description,
              photo_required, status::text, review_status::text)::text
   from public.tasks where repeated_from = tests.id('gorevA_2gun')),
  row(tests.id('haftaA'), tests.bugun() + 1, 'TYT', 'Türkçe', 'Paragraf', 'paragraf_okuma', 40, 40, 'X Yayınları', 'Paragraf',
      true, 'bekliyor', null::text)::text,
  'kopya: aynı alanlar ve fotoğraf zorunluluğu; durum bekliyor, inceleme boş, yarının haftasında');
select is((select count(*) from public.submissions s join public.tasks t on t.id = s.task_id where t.repeated_from = tests.id('gorevA_2gun')),
  0::bigint, 'kopyaya teslim geçmez');
select throws_ok(format('select public.review_task(%L, %L, %L, %L)', tests.id('gorevA_2gun'), 'tekrar_et',
    (select student_activity_at from public.tasks where id = tests.id('gorevA_2gun')), tests.bugun() + 2),
  'YK010', null, 'bir görev ikinci kez kopyalanamaz');
select tests.giris('ogrenciA');
select is(tests.gorunen(format('select 1 from public.tasks where repeated_from = %L', tests.id('gorevA_2gun'))), 1::bigint,
  'öğrenci yayındaki haftadaki kopyayı görür');

-- Kopya silinince yeniden kopyalanabilir; taslak haftaya (haftaA2: bugün+4 … bugün+10)
select tests.giris('koc1');
select lives_ok(format('delete from public.tasks where repeated_from = %L', tests.id('gorevA_2gun')), 'koç kopyayı siler');
select is((select review_status::text from public.tasks where id = tests.id('gorevA_2gun')), 'tekrar_et',
  'kopya silinince asıl görevin sonucu kalır');
select lives_ok(format('select public.review_task(%L, %L, %L, %L)', tests.id('gorevA_2gun'), 'tekrar_et',
    (select student_activity_at from public.tasks where id = tests.id('gorevA_2gun')), tests.bugun() + 5),
  'koç taslak haftadaki bir güne kopyalar');
select tests.cikis();
select is((select week_id from public.tasks where repeated_from = tests.id('gorevA_2gun')), tests.id('haftaA2'),
  'kopya taslak haftaya eklendi');
select is((select status::text from public.weeks where id = tests.id('haftaA2')), 'draft', 'taslak hafta taslak kaldı');
select tests.giris('ogrenciA');
select is(tests.gorunen(format('select 1 from public.tasks where repeated_from = %L', tests.id('gorevA_2gun'))), 0::bigint,
  'öğrenci taslak haftadaki kopyayı görmez');

-- Hafta yoksa taslak olarak açılır (öğrencinin başlangıç gününe göre): ogrenciB, bugün+10
select tests.giris('ogrenciB');
select lives_ok(format('select public.set_task_status(%L, %L)', tests.id('gorevB'), 'kismen'), 'öğrenci B kısmen işaretler');
select tests.giris('koc1');
select lives_ok(format('select public.review_task(%L, %L, %L, %L, %L)', tests.id('gorevB'), 'tekrar_et',
    (select student_activity_at from public.tasks where id = tests.id('gorevB')), tests.bugun() + 10, 'Videoyu baştan izle'),
  'koç, haftası olmayan bir güne kopyalar');
select tests.cikis();
select is(
  (select row(w.start_date, w.status::text)::text from public.weeks w join public.tasks t on t.week_id = w.id
   where t.repeated_from = tests.id('gorevB')),
  row((tests.bugun() + 10) - ((extract(isodow from tests.bugun() + 10)::int - 1 + 7) % 7), 'draft')::text,
  'yeni hafta öğrencinin başlangıç gününde (Pazartesi) taslak olarak açıldı');

-- Çakışan hafta açılamaz (YK012). ogrenciC'nin haftası bugün-3 … bugün+3. Başlangıç gününü (kuralı atlayarak)
-- bugün+1'in gününe çekiyoruz: bugün+5 için hesaplanan hafta bugün+1'de başlar ve haftaC ile çakışır.
alter table public.profiles disable trigger limit_week_start_day_change;
update public.profiles set week_start_day = extract(isodow from tests.bugun() + 1)::smallint where id = tests.id('ogrenciC');
alter table public.profiles enable trigger limit_week_start_day_change;
select tests.giris('ogrenciC');
select lives_ok(format('select public.set_task_status(%L, %L)', tests.id('gorevC'), 'tamamlandi'), 'öğrenci C tamamlar');
select tests.giris('koc2');
select throws_ok(format('select public.review_task(%L, %L, %L, %L)', tests.id('gorevC'), 'tekrar_et',
    (select student_activity_at from public.tasks where id = tests.id('gorevC')), tests.bugun() + 5),
  'YK012', null, 'açılacak hafta mevcut bir haftayla çakışıyorsa kopya reddedilir');
select tests.cikis();
select is((select review_status from public.tasks where id = tests.id('gorevC')), null, 'reddedilen işlem hiçbir şey yazmadı (atomik)');
select is((select count(*) from public.weeks where student_id = tests.id('ogrenciC')), 1::bigint, 'yeni hafta açılmadı');

-- ===========================================================================
-- Panel sayaçları
-- ===========================================================================
select tests.giris('koc1');
select is((select count(*) from public.coach_student_stats()), 2::bigint, 'koç 1 iki öğrencisinin sayaçlarını görür');
select is(
  (select row(pending_reviews, unread_comments, last_activity_at is not null, archived)::text
   from public.coach_student_stats() where student_id = tests.id('ogrenciA')),
  row(1, 1, true, false)::text,
  'öğrenci A: 1 bekleyen inceleme (geri alınan), 1 okunmamış yorum, son işlem var');
select is(
  (select row(pending_reviews, unread_comments)::text from public.coach_student_stats() where student_id = tests.id('ogrenciB')),
  row(0, 1)::text,
  'öğrenci B: incelenen görev beklemiyor, kopya bekliyor durumunda; 1 okunmamış yorum');
select tests.giris('koc2');
select is((select count(*) from public.coach_student_stats() where student_id in (tests.id('ogrenciA'), tests.id('ogrenciB'))),
  0::bigint, 'koç 2 başka koçun öğrencilerinin sayaçlarını göremez');
select tests.giris('ogrenciA');
select is((select count(*) from public.coach_student_stats()), 0::bigint, 'öğrenci sayaç listesi boş');

select * from finish();
rollback;
