-- 5. adım: set_task_status, boş teslim satırının silinmesi ve fotoğraf zorunluluğu (YK003)
begin;
\ir ../fixtures/veri.psql
select no_plan();

-- ===========================================================================
-- Şema
-- ===========================================================================
select has_function('public', 'set_task_status', array['uuid', 'task_status', 'text', 'jsonb'], 'set_task_status fonksiyonu var');
select is(
  (select prosecdef from pg_proc where oid = 'public.set_task_status(uuid, public.task_status, text, jsonb)'::regprocedure),
  false, 'set_task_status security invoker (RLS''ye ve görev trigger''larına tabi)');
select is(
  has_function_privilege('anon', 'public.set_task_status(uuid, public.task_status, text, jsonb)', 'execute'),
  false, 'anon set_task_status çalıştıramaz');
select has_trigger('public', 'tasks', 'require_photo_on_complete', 'fotoğraf zorunluluğu trigger''ı var');
select is(
  (select count(*) from pg_policies where schemaname = 'public' and tablename = 'submissions' and cmd = 'DELETE'),
  1::bigint, 'submissions için tek bir silme politikası var (boş teslim)');

-- ===========================================================================
-- Durum değiştirme (gorevA_2gun: teslimi yok, kilit sınırında)
-- ===========================================================================
select tests.giris('ogrenciA');
select lives_ok(format('select public.set_task_status(%L, %L)', tests.id('gorevA_2gun'), 'tamamlandi'),
  'öğrenci görevini tamamlandı yapabilir');
select is((select status::text from public.tasks where id = tests.id('gorevA_2gun')), 'tamamlandi', 'durum tamamlandı oldu');
select is((select count(*) from public.submissions where task_id = tests.id('gorevA_2gun')), 0::bigint,
  'tamamlandı işaretlemek teslim satırı açmaz');
select lives_ok(format('select public.set_task_status(%L, %L)', tests.id('gorevA_2gun'), 'kismen'),
  'öğrenci görevini kısmen yapıldı yapabilir');

-- Yapılamadı: neden zorunlu
select throws_ok(format('select public.set_task_status(%L, %L)', tests.id('gorevA_2gun'), 'yapilamadi'),
  'YK004', null, 'nedensiz yapılamadı: YK004');
select throws_ok(format('select public.set_task_status(%L, %L, %L)', tests.id('gorevA_2gun'), 'yapilamadi', '   '),
  'YK004', null, 'yalnızca boşluktan oluşan neden: YK004');
select throws_ok(format('select public.set_task_status(%L, %L, %L)', tests.id('gorevA_2gun'), 'yapilamadi', repeat('a', 501)),
  '22001', null, '500 karakterden uzun neden: 22001');
select is((select status::text from public.tasks where id = tests.id('gorevA_2gun')), 'kismen',
  'hatalı denemeler durumu değiştirmedi');

select lives_ok(format('select public.set_task_status(%L, %L, %L)', tests.id('gorevA_2gun'), 'yapilamadi', '  Zaman yetmedi  '),
  'nedenli yapılamadı kaydedilir');
select is((select status::text from public.tasks where id = tests.id('gorevA_2gun')), 'yapilamadi', 'durum yapılamadı oldu');
select is((select reason_if_failed from public.submissions where task_id = tests.id('gorevA_2gun')), 'Zaman yetmedi',
  'neden teslim satırına (boşlukları kırpılarak) yazıldı');
select lives_ok(format('select public.set_task_status(%L, %L, %L)', tests.id('gorevA_2gun'), 'yapilamadi', 'Hastaydım'),
  'neden sonradan değiştirilebilir');
select is((select reason_if_failed from public.submissions where task_id = tests.id('gorevA_2gun')), 'Hastaydım', 'neden güncellendi');
select is((select count(*) from public.submissions where task_id = tests.id('gorevA_2gun')), 1::bigint, 'hâlâ tek teslim satırı var');

select lives_ok(format('select public.set_task_status(%L, %L)', tests.id('gorevA_2gun'), 'bekliyor'),
  'yapılamadı → bekliyor');
select is((select count(*) from public.submissions where task_id = tests.id('gorevA_2gun')), 0::bigint,
  'yalnızca neden taşıyan teslim satırı tamamen silindi');

-- Dolu teslim (teslimA: sayılar, süre, not ve fotoğraf var).
-- Yapılamadı: sayılar ve süre silinir (6. adım), not ve fotoğraf kalır. Sonra Tamamlandı: yalnızca neden boşalır.
select lives_ok(format('select public.set_task_status(%L, %L, %L)', tests.id('gorevA_bugun'), 'yapilamadi', 'Kaynak yanımda değildi'),
  'dolu teslimi olan görev de yapılamadı yapılabilir');
select is((select row(id, solved, correct, wrong, blank, minutes, note, reason_if_failed)::text
           from public.submissions where task_id = tests.id('gorevA_bugun')),
  row(tests.id('teslimA'), null::int, null::int, null::int, null::int, null::int, 'A notu', 'Kaynak yanımda değildi')::text,
  'yapılamadı: neden eklendi, sayılar ve süre silindi, not kaldı');
select is((select count(*) from public.submission_photos where submission_id = tests.id('teslimA')), 1::bigint,
  'yapılamadı: fotoğraf kaldı');
select lives_ok(format('select public.set_task_status(%L, %L)', tests.id('gorevA_bugun'), 'tamamlandi'),
  'yapılamadı → tamamlandı');
select is((select row(id, note, reason_if_failed)::text from public.submissions where task_id = tests.id('gorevA_bugun')),
  row(tests.id('teslimA'), 'A notu', null::text)::text, 'dolu teslim silinmedi, yalnızca neden boşaldı');

-- Kilit ve yetki
select throws_ok(format('select public.set_task_status(%L, %L)', tests.id('gorevA_eski'), 'tamamlandi'),
  '42501', null, '3 gün önceki görev kilitli: 42501');
select throws_ok(format('select public.set_task_status(%L, %L, %L)', tests.id('gorevA_eski'), 'yapilamadi', 'Unuttum'),
  '42501', null, 'kilitli göreve neden de yazılamaz');
select throws_ok(format('select public.set_task_status(%L, %L)', tests.id('gorevB'), 'tamamlandi'),
  'P0002', null, 'başka öğrencinin görevi: P0002');
select throws_ok(format('select public.set_task_status(%L, %L)', tests.id('gorevA_taslak'), 'tamamlandi'),
  'P0002', null, 'taslak haftadaki görev: P0002');
select throws_ok(format('select public.set_task_status(%L, %L)', gen_random_uuid(), 'tamamlandi'),
  'P0002', null, 'olmayan görev: P0002');
select tests.giris('koc1');
select throws_ok(format('select public.set_task_status(%L, %L)', tests.id('gorevA_2gun'), 'tamamlandi'),
  'P0002', null, 'koç öğrencisi adına durum işaretleyemez');
select tests.giris('veli');
select throws_ok(format('select public.set_task_status(%L, %L)', tests.id('gorevA_2gun'), 'tamamlandi'),
  'P0002', null, 'veli durum işaretleyemez');
select tests.anonim();
select throws_ok(format('select public.set_task_status(%L, %L)', tests.id('gorevA_2gun'), 'tamamlandi'),
  '42501', null, 'ziyaretçi fonksiyonu çağıramaz');
select tests.cikis();
select is((select status::text from public.tasks where id = tests.id('gorevA_eski')), 'bekliyor', 'kilitli görev değişmedi');
select is((select count(*) from public.submissions where task_id = tests.id('gorevA_eski')), 0::bigint, 'kilitli göreve teslim açılmadı');
select is((select status::text from public.tasks where id = tests.id('gorevB')), 'bekliyor', 'B''nin görevi değişmedi');
select is((select status::text from public.tasks where id = tests.id('gorevA_2gun')), 'bekliyor', 'koç/veli denemeleri durumu değiştirmedi');

-- ===========================================================================
-- Boş teslim satırı için dar silme politikası (API'den doğrudan silme)
-- ===========================================================================
insert into public.submissions (task_id) values (tests.id('gorevA_2gun')), (tests.id('gorevA_eski'));

select tests.giris('ogrenciA');
delete from public.submissions where task_id = tests.id('gorevA_bugun');
delete from public.submissions where task_id = tests.id('gorevA_eski');
select tests.giris('ogrenciB');
delete from public.submissions where task_id = tests.id('gorevA_2gun');
select tests.giris('koc1');
delete from public.submissions where task_id = tests.id('gorevA_2gun');
select tests.cikis();
select is((select count(*) from public.submissions where task_id = tests.id('gorevA_bugun')), 1::bigint,
  'öğrenci dolu teslimini silemez');
select is((select count(*) from public.submissions where task_id = tests.id('gorevA_eski')), 1::bigint,
  'öğrenci kilitli görevin boş teslimini silemez');
select is((select count(*) from public.submissions where task_id = tests.id('gorevA_2gun')), 1::bigint,
  'başka öğrenci ve koç boş teslimi silemez');

select tests.giris('ogrenciA');
delete from public.submissions where task_id = tests.id('gorevA_2gun');
select tests.cikis();
select is((select count(*) from public.submissions where task_id = tests.id('gorevA_2gun')), 0::bigint,
  'öğrenci kendi kilitsiz görevinin boş teslimini silebilir');
delete from public.submissions where task_id = tests.id('gorevA_eski');

-- ===========================================================================
-- Uçtan uca: Yapılamadı → Bekliyor sonrası teslim satırı kalmıyor,
-- koç görevi silebiliyor ve haftayı taslağa alabiliyor (ileriki bir günde)
-- ===========================================================================
insert into public.weeks (id, student_id, start_date, status)
values ('a0000000-0000-0000-0000-0000000000e1', tests.id('ogrenciA'), tests.bugun() + 11, 'published');
insert into public.tasks (id, week_id, student_id, date, subject, description)
values ('a1000000-0000-0000-0000-0000000000e1', 'a0000000-0000-0000-0000-0000000000e1', tests.id('ogrenciA'),
        tests.bugun() + 11, 'Kimya', 'Gelecek görev');

select tests.giris('ogrenciA');
select lives_ok($$select public.set_task_status('a1000000-0000-0000-0000-0000000000e1', 'yapilamadi', 'Hastaydım')$$,
  'öğrenci ileriki bir günün görevini işaretleyebilir');
select tests.giris('koc1');
select throws_ok($$update public.weeks set status = 'draft' where id = 'a0000000-0000-0000-0000-0000000000e1'$$,
  '23514', null, 'yapılamadı işaretliyken hafta taslağa alınamaz');
select tests.giris('ogrenciA');
select lives_ok($$select public.set_task_status('a1000000-0000-0000-0000-0000000000e1', 'bekliyor')$$,
  'öğrenci işaretini geri alır');
select tests.cikis();
select is((select count(*) from public.submissions where task_id = 'a1000000-0000-0000-0000-0000000000e1'), 0::bigint,
  'yapılamadı → bekliyor sonrası teslim satırı kalmadı');
select is((select status::text from public.tasks where id = 'a1000000-0000-0000-0000-0000000000e1'), 'bekliyor',
  'görev yeniden bekliyor (koçun silme denetimi: teslim yok, durum bekliyor)');

select tests.giris('koc1');
select lives_ok($$update public.weeks set status = 'draft' where id = 'a0000000-0000-0000-0000-0000000000e1'$$,
  'koç haftayı taslağa alabilir');
select lives_ok($$delete from public.tasks where id = 'a1000000-0000-0000-0000-0000000000e1'$$,
  'koç görevi silebilir');
select tests.cikis();
select is((select status::text from public.weeks where id = 'a0000000-0000-0000-0000-0000000000e1'), 'draft', 'hafta taslakta');
select is((select count(*) from public.tasks where id = 'a1000000-0000-0000-0000-0000000000e1'), 0::bigint, 'görev silindi');

-- ===========================================================================
-- YK003: fotoğraf zorunlu görev
-- ===========================================================================
update public.tasks set photo_required = true, status = 'bekliyor' where id = tests.id('gorevA_2gun');

select tests.giris('ogrenciA');
select throws_ok(format('select public.set_task_status(%L, %L)', tests.id('gorevA_2gun'), 'tamamlandi'),
  'YK003', null, 'fotoğrafsız tamamlandı: YK003');
select throws_ok($$update public.tasks set status = 'tamamlandi' where id = '$$ || tests.id('gorevA_2gun') || $$'$$,
  'YK003', null, 'fonksiyon atlanıp doğrudan UPDATE yapılsa da YK003');
select lives_ok(format('select public.set_task_status(%L, %L)', tests.id('gorevA_2gun'), 'kismen'),
  'fotoğraf zorunlu görev fotoğrafsız kısmen yapılabilir');
select lives_ok(format('select public.set_task_status(%L, %L, %L)', tests.id('gorevA_2gun'), 'yapilamadi', 'Zaman yetmedi'),
  'fotoğraf zorunlu görev fotoğrafsız yapılamadı yapılabilir');
select tests.cikis();

-- Fotoğraf eklenince tamamlanabilir; neden boşalır, fotoğraflı satır kalır
insert into public.submission_photos (submission_id, storage_path)
select s.id, tests.id('ogrenciA') || '/' || s.id || '/foto.jpg'
from public.submissions s where s.task_id = tests.id('gorevA_2gun');
select tests.giris('ogrenciA');
select lives_ok(format('select public.set_task_status(%L, %L)', tests.id('gorevA_2gun'), 'tamamlandi'),
  'fotoğrafı olan görev tamamlandı yapılabilir');
select tests.cikis();
select is((select row(reason_if_failed, (select count(*) from public.submission_photos p where p.submission_id = s.id))::text
           from public.submissions s where s.task_id = tests.id('gorevA_2gun')),
  row(null::text, 1::bigint)::text, 'fotoğraflı teslim silinmedi, yalnızca neden boşaldı');

-- Kural yalnızca durum "tamamlandi"ya geçerken çalışır
update public.tasks set status = 'tamamlandi' where id = tests.id('gorevA_eski');
select tests.giris('koc1');
select lives_ok($$update public.tasks set photo_required = true where id = '$$ || tests.id('gorevA_eski') || $$'$$,
  'koç tamamlanmış görevde fotoğraf zorunluluğunu sonradan açabilir');
select lives_ok($$update public.tasks set description = 'Kuvvet tekrarı (düzeltildi)', status = 'tamamlandi' where id = '$$ || tests.id('gorevA_eski') || $$'$$,
  'durumu değişmeyen tamamlanmış görev fotoğrafsız da düzenlenebilir');
select tests.cikis();
select is((select row(status, photo_required)::text from public.tasks where id = tests.id('gorevA_eski')),
  row('tamamlandi'::public.task_status, true)::text, 'görev tamamlandı ve fotoğraf zorunlu olarak kaldı');

-- Kilitli ve fotoğraf zorunlu görevde kilit önce denetlenir (öğrenci "kilitli" mesajını görür)
update public.tasks set status = 'kismen' where id = tests.id('gorevA_eski');
select tests.giris('ogrenciA');
select throws_ok(format('select public.set_task_status(%L, %L)', tests.id('gorevA_eski'), 'tamamlandi'),
  '42501', null, 'kilitli + fotoğraf zorunlu: önce kilit (42501)');
select tests.cikis();

select * from finish();
rollback;
