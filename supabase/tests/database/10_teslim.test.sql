-- 6. adım: teslim ayrıntıları (set_task_status + p_details), sayıların tutarlılığı, open_submission
begin;
\ir ../fixtures/veri.psql
select no_plan();

-- ===========================================================================
-- Şema
-- ===========================================================================
select has_function('public', 'open_submission', array['uuid'], 'open_submission fonksiyonu var');
select has_function('public', 'delete_submission_photo', array['uuid'], 'delete_submission_photo fonksiyonu var');
select is((select count(*) from pg_proc where proname = 'set_task_status' and pronamespace = 'public'::regnamespace),
  1::bigint, 'set_task_status''un tek sürümü var (eski 3 parametreli kaldırıldı)');
select is((select bool_or(prosecdef) from pg_proc
           where proname in ('open_submission', 'delete_submission_photo') and pronamespace = 'public'::regnamespace),
  false, 'open_submission ve delete_submission_photo security invoker');
select is(has_function_privilege('anon', 'public.open_submission(uuid)', 'execute'), false, 'anon open_submission çalıştıramaz');
select is(has_function_privilege('anon', 'public.delete_submission_photo(uuid)', 'execute'), false,
  'anon delete_submission_photo çalıştıramaz');
select is((select count(*) from pg_constraint where conrelid = 'public.submissions'::regclass
           and conname in ('submissions_sayilar_tutarli', 'submissions_ust_sinirlar')),
  2::bigint, 'submissions: tutarlılık ve üst sınır kısıtları var');

-- ===========================================================================
-- Tutarlılık kısıtı (her rol için; burada yönetici olarak doğrudan yazılıyor)
-- ===========================================================================
select throws_ok(format('insert into public.submissions (task_id, correct) values (%L, 5)', tests.id('gorevA_2gun')),
  '23514', null, 'doğru dolu, çözülen boş: 23514');
select throws_ok(format('insert into public.submissions (task_id, blank) values (%L, 5)', tests.id('gorevA_2gun')),
  '23514', null, 'boş dolu, çözülen boş: 23514');
select throws_ok(format('insert into public.submissions (task_id, solved, correct, wrong, blank) values (%L, 20, 15, 4, 2)', tests.id('gorevA_2gun')),
  '23514', null, 'D + Y + B (21) > çözülen (20): 23514');
select throws_ok(format('insert into public.submissions (task_id, solved) values (%L, 1001)', tests.id('gorevA_2gun')),
  '23514', null, 'çözülen > 1000: 23514');
select throws_ok(format('insert into public.submissions (task_id, minutes) values (%L, 1441)', tests.id('gorevA_2gun')),
  '23514', null, 'süre > 1440 dk: 23514');
select throws_ok(format('insert into public.submissions (task_id, note) values (%L, %L)', tests.id('gorevA_2gun'), repeat('n', 1001)),
  '23514', null, 'not > 1000 karakter: 23514');
select lives_ok(format('insert into public.submissions (task_id, solved, correct, wrong, blank) values (%L, 20, 15, 3, 2)', tests.id('gorevA_2gun')),
  'D + Y + B = çözülen kabul edilir');
delete from public.submissions where task_id = tests.id('gorevA_2gun');

-- Öğrenci API'den doğrudan yazsa da kural geçerli
select tests.giris('ogrenciA');
select throws_ok(format('update public.submissions set solved = null where id = %L', tests.id('teslimA')),
  '23514', null, 'öğrenci D/Y/B dururken çözüleni silemez');
select throws_ok(format('update public.submissions set correct = 50 where id = %L', tests.id('teslimA')),
  '23514', null, 'öğrenci D + Y + B''yi çözülenin üstüne çıkaramaz');
select tests.cikis();

-- ===========================================================================
-- set_task_status + ayrıntılar (gorevA_2gun: teslimi yok, kilit sınırında)
-- ===========================================================================
select tests.giris('ogrenciA');
select lives_ok(format('select public.set_task_status(%L, %L, null, %L)', tests.id('gorevA_2gun'), 'tamamlandi',
    '{"solved": 40, "correct": 30, "wrong": 8, "blank": 2, "minutes": 50, "note": "  Paragraf iyi gitti  "}'),
  'durum ve ayrıntılar tek çağrıda kaydedilir');
select tests.cikis();
select is((select status::text from public.tasks where id = tests.id('gorevA_2gun')), 'tamamlandi', 'durum tamamlandı');
select is((select row(solved, correct, wrong, blank, minutes, note)::text from public.submissions where task_id = tests.id('gorevA_2gun')),
  row(40, 30, 8, 2, 50, 'Paragraf iyi gitti')::text, 'ayrıntılar yazıldı, not kırpıldı');
select is((select net from public.submissions where task_id = tests.id('gorevA_2gun')), 28::numeric, 'net = 30 − 8/4 = 28');

-- Ayrıntısız durum değişikliği ayrıntılara dokunmaz
select tests.giris('ogrenciA');
select lives_ok(format('select public.set_task_status(%L, %L)', tests.id('gorevA_2gun'), 'kismen'), 'tamamlandı → kısmen (ayrıntısız)');
select tests.cikis();
select is((select row(solved, minutes, note)::text from public.submissions where task_id = tests.id('gorevA_2gun')),
  row(40, 50, 'Paragraf iyi gitti')::text, 'ayrıntısız durum değişikliği sayıları ve notu korur');

-- Hatalı ayrıntılar: hiçbir şey değişmez (atomik)
select tests.giris('ogrenciA');
select throws_ok(format('select public.set_task_status(%L, %L, null, %L)', tests.id('gorevA_2gun'), 'tamamlandi', '{"correct": 5}'),
  'YK006', null, 'çözülen boş, doğru dolu: YK006');
select throws_ok(format('select public.set_task_status(%L, %L, null, %L)', tests.id('gorevA_2gun'), 'tamamlandi',
    '{"solved": 20, "correct": 15, "wrong": 6}'),
  'YK006', null, 'D + Y > çözülen: YK006');
select throws_ok(format('select public.set_task_status(%L, %L, null, %L)', tests.id('gorevA_2gun'), 'tamamlandi', '{"solved": 1001}'),
  '22003', null, 'çözülen > 1000: 22003');
select throws_ok(format('select public.set_task_status(%L, %L, null, %L)', tests.id('gorevA_2gun'), 'tamamlandi', '{"minutes": 1441}'),
  '22003', null, 'süre > 1440: 22003');
select throws_ok(format('select public.set_task_status(%L, %L, null, %L)', tests.id('gorevA_2gun'), 'tamamlandi', '{"solved": -1}'),
  '22023', null, 'negatif sayı: 22023');
select throws_ok(format('select public.set_task_status(%L, %L, null, %L)', tests.id('gorevA_2gun'), 'tamamlandi', '{"solved": 2.5}'),
  '22023', null, 'kesirli sayı: 22023');
select throws_ok(format('select public.set_task_status(%L, %L, null, %L)', tests.id('gorevA_2gun'), 'tamamlandi', '{"solved": "5"}'),
  '22023', null, 'metin olarak sayı: 22023');
select throws_ok(format('select public.set_task_status(%L, %L, null, %L)', tests.id('gorevA_2gun'), 'tamamlandi', '[1, 2]'),
  '22023', null, 'ayrıntı nesne değil: 22023');
select throws_ok(format('select public.set_task_status(%L, %L, null, %L)', tests.id('gorevA_2gun'), 'tamamlandi', '{"note": 5}'),
  '22023', null, 'not metin değil: 22023');
select throws_ok(format('select public.set_task_status(%L, %L, null, %L)', tests.id('gorevA_2gun'), 'tamamlandi',
    json_build_object('note', repeat('n', 1001))),
  '22001', null, 'not > 1000 karakter: 22001');
select tests.cikis();
select is((select status::text from public.tasks where id = tests.id('gorevA_2gun')), 'kismen', 'hatalı denemeler durumu değiştirmedi');
select is((select row(solved, correct, wrong, blank, minutes)::text from public.submissions where task_id = tests.id('gorevA_2gun')),
  row(40, 30, 8, 2, 50)::text, 'hatalı denemeler ayrıntıları değiştirmedi');

-- Eksik anahtar = boş; D/Y/B'siz çözülen ve "Bekliyor" ile ayrıntı kabul edilir
select tests.giris('ogrenciA');
select lives_ok(format('select public.set_task_status(%L, %L, null, %L)', tests.id('gorevA_2gun'), 'bekliyor', '{"solved": 25}'),
  'bekliyor durumunda yalnızca çözülen kaydedilebilir');
select tests.cikis();
select is((select row(solved, correct, minutes, note)::text from public.submissions where task_id = tests.id('gorevA_2gun')),
  row(25, null::int, null::int, null::text)::text, 'gönderilmeyen alanlar boşaldı');

-- ===========================================================================
-- Yapılamadı: sayılar ve süre silinir; not ve fotoğraf kalır
-- ===========================================================================
select tests.giris('ogrenciA');
select lives_ok(format('select public.set_task_status(%L, %L, null, %L)', tests.id('gorevA_2gun'), 'tamamlandi',
    '{"solved": 40, "correct": 30, "wrong": 8, "minutes": 50, "note": "Not 1"}'), 'yeniden tamamlandı + ayrıntı');
-- Karttan tek dokunuş (ayrıntısız)
select lives_ok(format('select public.set_task_status(%L, %L, %L)', tests.id('gorevA_2gun'), 'yapilamadi', 'Zaman yetmedi'),
  'tamamlandı → yapılamadı (karttan)');
select tests.cikis();
select is((select row(solved, correct, wrong, blank, minutes, net, note, reason_if_failed)::text
           from public.submissions where task_id = tests.id('gorevA_2gun')),
  row(null::int, null::int, null::int, null::int, null::int, null::numeric, 'Not 1', 'Zaman yetmedi')::text,
  'karttan yapılamadı: sayılar, süre ve net silindi; not kaldı');

-- Ayrıntı penceresinden: sayılar gönderilse de yazılmaz, not penceredeki değer olur
select tests.giris('ogrenciA');
select lives_ok(format('select public.set_task_status(%L, %L, null, %L)', tests.id('gorevA_2gun'), 'kismen', '{"solved": 10, "minutes": 20, "note": "Not 1"}'),
  'kısmen + ayrıntı');
select lives_ok(format('select public.set_task_status(%L, %L, %L, %L)', tests.id('gorevA_2gun'), 'yapilamadi', 'Hastaydım',
    '{"solved": 10, "correct": 5, "minutes": 20, "note": "Not 2"}'),
  'kısmen → yapılamadı (ayrıntı penceresinden)');
select tests.cikis();
select is((select row(solved, correct, minutes, note, reason_if_failed)::text from public.submissions where task_id = tests.id('gorevA_2gun')),
  row(null::int, null::int, null::int, 'Not 2', 'Hastaydım')::text, 'pencereden yapılamadı: sayılar yazılmadı, not güncellendi');

-- Notu da boşaltılırsa satır tamamen silinir (boş teslim kuralı)
select tests.giris('ogrenciA');
select lives_ok(format('select public.set_task_status(%L, %L, null, %L)', tests.id('gorevA_2gun'), 'tamamlandi', '{}'),
  'yapılamadı → tamamlandı, ayrıntılar boş');
select tests.cikis();
select is((select count(*) from public.submissions where task_id = tests.id('gorevA_2gun')), 0::bigint,
  'boş ayrıntı kaydı sonrası teslim satırı kalmadı');
select is((select status::text from public.tasks where id = tests.id('gorevA_2gun')), 'tamamlandi', 'durum tamamlandı');

-- ===========================================================================
-- Kilit ve yetki (ayrıntılarla)
-- ===========================================================================
select tests.giris('ogrenciA');
select throws_ok(format('select public.set_task_status(%L, %L, null, %L)', tests.id('gorevA_eski'), 'tamamlandi', '{"solved": 5}'),
  '42501', null, 'kilitli göreve ayrıntı yazılamaz: 42501');
select throws_ok(format('select public.set_task_status(%L, %L, null, %L)', tests.id('gorevB'), 'tamamlandi', '{"solved": 5}'),
  'P0002', null, 'başka öğrencinin görevine ayrıntı yazılamaz: P0002');
select tests.giris('koc1');
select throws_ok(format('select public.set_task_status(%L, %L, null, %L)', tests.id('gorevA_bugun'), 'tamamlandi', '{"solved": 5}'),
  'P0002', null, 'koç öğrencisi adına ayrıntı yazamaz');
select tests.cikis();
select is((select count(*) from public.submissions where task_id = tests.id('gorevA_eski')), 0::bigint, 'kilitli göreve teslim açılmadı');
select is((select solved from public.submissions where id = tests.id('teslimA')), 60, 'koçun denemesi teslimi değiştirmedi');

-- ===========================================================================
-- open_submission
-- ===========================================================================
select tests.giris('ogrenciA');
select isnt((select public.open_submission(tests.id('gorevA_2gun'))), null, 'open_submission yeni teslim satırı açar');
select is((select public.open_submission(tests.id('gorevA_2gun'))),
  (select id from public.submissions where task_id = tests.id('gorevA_2gun')), 'ikinci çağrı aynı satırı döndürür');
select is((select public.open_submission(tests.id('gorevA_bugun'))), tests.id('teslimA'), 'var olan teslimi döndürür');
select throws_ok(format('select public.open_submission(%L)', tests.id('gorevA_eski')), '42501', null, 'kilitli görev: 42501');
select throws_ok(format('select public.open_submission(%L)', tests.id('gorevB')), 'P0002', null, 'başka öğrencinin görevi: P0002');
select throws_ok(format('select public.open_submission(%L)', tests.id('gorevA_taslak')), 'P0002', null, 'taslak haftadaki görev: P0002');
select tests.giris('koc1');
select throws_ok(format('select public.open_submission(%L)', tests.id('gorevA_2gun')), 'P0002', null, 'koç teslim açamaz');
select tests.cikis();
select is((select count(*) from public.submissions where task_id = tests.id('gorevA_2gun')), 1::bigint, 'tek satır açıldı');
select is((select private.is_empty_submission(id) from public.submissions where task_id = tests.id('gorevA_2gun')), true,
  'açılan satır boş');

-- Boş satır, bir sonraki durum kaydında silinir
select tests.giris('ogrenciA');
select lives_ok(format('select public.set_task_status(%L, %L)', tests.id('gorevA_2gun'), 'kismen'), 'durum kaydı');
select tests.cikis();
select is((select count(*) from public.submissions where task_id = tests.id('gorevA_2gun')), 0::bigint,
  'yarım kalan yüklemeden kalan boş satır durum kaydında silindi');

-- Boş satır koçun haftayı taslağa almasını engellemez; dolu satır engeller
insert into public.weeks (id, student_id, start_date, status)
values ('a0000000-0000-0000-0000-0000000000f1', tests.id('ogrenciA'), tests.bugun() + 11, 'published');
insert into public.tasks (id, week_id, student_id, date, subject, description)
values ('a1000000-0000-0000-0000-0000000000f1', 'a0000000-0000-0000-0000-0000000000f1', tests.id('ogrenciA'),
        tests.bugun() + 11, 'Kimya', 'Gelecek görev');
select tests.giris('ogrenciA');
select lives_ok($$select public.open_submission('a1000000-0000-0000-0000-0000000000f1')$$, 'öğrenci gelecek göreve boş teslim açar');
select tests.giris('koc1');
select lives_ok($$update public.weeks set status = 'draft' where id = 'a0000000-0000-0000-0000-0000000000f1'$$,
  'boş teslim satırı varken hafta taslağa alınabilir');
select lives_ok($$update public.weeks set status = 'published' where id = 'a0000000-0000-0000-0000-0000000000f1'$$, 'yeniden yayınla');
select tests.giris('ogrenciA');
select lives_ok($$select public.set_task_status('a1000000-0000-0000-0000-0000000000f1', 'bekliyor', null, '{"minutes": 30}')$$,
  'öğrenci bekliyor durumunda süre girer');
select tests.giris('koc1');
select throws_ok($$update public.weeks set status = 'draft' where id = 'a0000000-0000-0000-0000-0000000000f1'$$,
  '23514', null, 'dolu teslim varken hafta taslağa alınamaz');
select tests.cikis();

select * from finish();
rollback;
