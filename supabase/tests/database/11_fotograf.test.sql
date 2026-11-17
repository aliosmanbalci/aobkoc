-- 6. adım: fotoğraflarda 2 gün kilidi, depo yolları, son zorunlu fotoğraf (YK005), koç görünürlüğü, yetim dosyalar
begin;
\ir ../fixtures/veri.psql
select no_plan();

-- {öğrenci}/{teslim}/{dosya}
create function tests.yol(ogrenci text, teslim uuid, dosya text) returns text
language sql immutable as $$ select tests.id(ogrenci) || '/' || teslim || '/' || dosya $$;

-- Ek veri: kilitli göreve (gorevA_eski) ait teslim, fotoğrafı ve dosyası
insert into public.submissions (id, task_id, minutes)
values ('a2000000-0000-0000-0000-0000000000e1', tests.id('gorevA_eski'), 30);
insert into storage.objects (bucket_id, name) values
  ('submission-photos', tests.yol('ogrenciA', 'a2000000-0000-0000-0000-0000000000e1', 'eski.jpg')),
  ('submission-photos', tests.yol('ogrenciA', 'a2000000-0000-0000-0000-0000000000e1', 'eski-yetim.jpg')),
  ('submission-photos', tests.yol('ogrenciA', 'a2000000-0000-0000-0000-0000000000e1', 'eski-yeni.jpg'));
insert into public.submission_photos (id, submission_id, storage_path)
values ('a3000000-0000-0000-0000-0000000000e1', 'a2000000-0000-0000-0000-0000000000e1',
        tests.yol('ogrenciA', 'a2000000-0000-0000-0000-0000000000e1', 'eski.jpg'));

-- ===========================================================================
-- Bucket
-- ===========================================================================
select is((select allowed_mime_types from storage.buckets where id = 'submission-photos'), array['image/jpeg'],
  'bucket yalnızca JPEG kabul eder');
select is((select file_size_limit from storage.buckets where id = 'submission-photos'), 2097152::bigint,
  'bucket dosya sınırı 2 MB');

-- ===========================================================================
-- 2 gün kilidi
-- ===========================================================================
select tests.giris('ogrenciA');
select throws_ok(format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'submission-photos',
    tests.yol('ogrenciA', 'a2000000-0000-0000-0000-0000000000e1', 'yeni.jpg')),
  '42501', null, 'kilitli görevin klasörüne dosya yüklenemez');
select throws_ok(format('insert into public.submission_photos (submission_id, storage_path) values (%L, %L)',
    'a2000000-0000-0000-0000-0000000000e1', tests.yol('ogrenciA', 'a2000000-0000-0000-0000-0000000000e1', 'eski-yeni.jpg')),
  '42501', null, 'kilitli göreve fotoğraf kaydı eklenemez');
delete from public.submission_photos where id = 'a3000000-0000-0000-0000-0000000000e1';
select throws_ok($$select public.delete_submission_photo('a3000000-0000-0000-0000-0000000000e1')$$,
  '42501', null, 'delete_submission_photo: kilitli görev 42501');
delete from storage.objects where name = tests.yol('ogrenciA', 'a2000000-0000-0000-0000-0000000000e1', 'eski-yetim.jpg');
select tests.cikis();
select is((select count(*) from public.submission_photos where id = 'a3000000-0000-0000-0000-0000000000e1'), 1::bigint,
  'kilitli görevin fotoğraf kaydı silinmedi');
select is((select count(*) from storage.objects where name = tests.yol('ogrenciA', 'a2000000-0000-0000-0000-0000000000e1', 'eski-yetim.jpg')),
  1::bigint, 'kilitli görevin klasöründeki dosya silinmedi');

-- Kilit sınırındaki görev (bugün − 2) açık: uçtan uca yükleme
select tests.giris('ogrenciA');
create temp table t_teslim on commit drop as select public.open_submission(tests.id('gorevA_2gun')) as id;
select lives_ok(format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'submission-photos',
    tests.yol('ogrenciA', (select id from t_teslim), 'sinir.jpg')),
  'kilit sınırındaki göreve dosya yüklenir');
select lives_ok(format('insert into public.submission_photos (submission_id, storage_path, width, height) values (%L, %L, 1200, 1600)',
    (select id from t_teslim), tests.yol('ogrenciA', (select id from t_teslim), 'sinir.jpg')),
  'kilit sınırındaki göreve fotoğraf kaydı eklenir');
select tests.cikis();

-- ===========================================================================
-- Depo yolu ve dosya denetimi
-- ===========================================================================
select tests.giris('ogrenciA');
select throws_ok(format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'submission-photos',
    tests.id('ogrenciA') || '/tek-seviye.jpg'),
  '42501', null, 'teslim klasörü olmayan yola yüklenemez');
select throws_ok(format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'submission-photos',
    tests.id('ogrenciA') || '/uuid-degil/x.jpg'),
  '42501', null, 'teslim kimliği uuid değilse yüklenemez');
select throws_ok(format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'submission-photos',
    tests.yol('ogrenciA', tests.id('teslimA'), 'alt/x.jpg')),
  '42501', null, 'fazladan alt klasöre yüklenemez');
select throws_ok(format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'submission-photos',
    tests.yol('ogrenciA', tests.id('teslimB'), 'x.jpg')),
  '42501', null, 'kendi klasöründe de olsa başkasının teslim kimliğiyle yüklenemez');
select throws_ok(format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'submission-photos',
    tests.yol('ogrenciA', gen_random_uuid(), 'x.jpg')),
  '42501', null, 'olmayan teslime yüklenemez');
select throws_ok(format('insert into public.submission_photos (submission_id, storage_path) values (%L, %L)',
    tests.id('teslimA'), tests.yol('ogrenciA', tests.id('teslimA'), 'dosyasi-yok.jpg')),
  '42501', null, 'depoda dosyası olmayan fotoğraf kaydı eklenemez');
select throws_ok(format('insert into public.submission_photos (submission_id, storage_path) values (%L, %L)',
    tests.id('teslimA'), tests.yol('ogrenciA', (select id from t_teslim), 'sinir.jpg')),
  '42501', null, 'başka teslimin klasöründeki dosya bu teslime kaydedilemez');

-- Kaydı duran dosya depodan silinemez (önce kayıt silinmeli); kaydı olmayan kendi dosyası silinir
delete from storage.objects where name = tests.yol('ogrenciA', tests.id('teslimA'), 'foto1.jpg');
select tests.cikis();
select is((select count(*) from storage.objects where name = tests.yol('ogrenciA', tests.id('teslimA'), 'foto1.jpg')), 1::bigint,
  'veritabanında kaydı duran dosya depodan silinemez');

-- ===========================================================================
-- Depoda 10 fotoğraf sınırı (teslimA'da 1 kayıt var; 9 daha ekleniyor)
-- ===========================================================================
insert into storage.objects (bucket_id, name)
select 'submission-photos', tests.yol('ogrenciA', tests.id('teslimA'), 'ek' || g || '.jpg') from generate_series(1, 9) g;
insert into public.submission_photos (submission_id, storage_path)
select tests.id('teslimA'), tests.yol('ogrenciA', tests.id('teslimA'), 'ek' || g || '.jpg') from generate_series(1, 9) g;
select tests.giris('ogrenciA');
select throws_ok(format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'submission-photos',
    tests.yol('ogrenciA', tests.id('teslimA'), 'on-birinci.jpg')),
  '42501', null, '10 fotoğrafı olan teslime 11. dosya yüklenemez');
select tests.cikis();
delete from public.submission_photos where submission_id = tests.id('teslimA') and storage_path like '%/ek%';

-- ===========================================================================
-- delete_submission_photo
-- ===========================================================================
select tests.giris('ogrenciB');
select throws_ok(format('select public.delete_submission_photo(%L)', tests.id('fotoA')), 'P0002', null,
  'başka öğrencinin fotoğrafı: P0002');
select tests.giris('koc1');
select throws_ok(format('select public.delete_submission_photo(%L)', tests.id('fotoA')), 'P0002', null, 'koç fotoğraf silemez');
select tests.giris('ogrenciA');
select is((select public.delete_submission_photo(tests.id('fotoA'))), tests.yol('ogrenciA', tests.id('teslimA'), 'foto1.jpg'),
  'öğrenci fotoğrafını siler, depo yolu döner');
select lives_ok(format('delete from storage.objects where name = %L', tests.yol('ogrenciA', tests.id('teslimA'), 'foto1.jpg')),
  'kaydı silinen dosya depodan silinir');
select tests.cikis();
select is((select count(*) from storage.objects where name = tests.yol('ogrenciA', tests.id('teslimA'), 'foto1.jpg')), 0::bigint,
  'dosya depodan silindi');
select is((select count(*) from public.submissions where id = tests.id('teslimA')), 1::bigint,
  'sayıları olan teslim fotoğraf silinince kalır');

-- Yalnızca fotoğrafı olan teslim: son fotoğraf silinince teslim de silinir; dosya yine silinebilir
select tests.giris('ogrenciA');
select is((select public.delete_submission_photo(id) from public.submission_photos where submission_id = (select id from t_teslim)),
  tests.yol('ogrenciA', (select id from t_teslim), 'sinir.jpg'), 'sınır görevinin fotoğrafı silindi');
select tests.cikis();
select is((select count(*) from public.submissions where id = (select id from t_teslim)), 0::bigint,
  'yalnızca fotoğraf taşıyan teslim, fotoğraf silinince boş kaldı ve silindi');
select tests.giris('ogrenciA');
delete from storage.objects where name = tests.yol('ogrenciA', (select id from t_teslim), 'sinir.jpg');
select tests.cikis();
select is((select count(*) from storage.objects where name = tests.yol('ogrenciA', (select id from t_teslim), 'sinir.jpg')), 0::bigint,
  'teslimi silinmiş klasördeki kendi dosyası silinebilir');

-- ===========================================================================
-- YK005: tamamlanmış ve fotoğraf zorunlu görevin son fotoğrafı
-- ===========================================================================
update public.tasks set photo_required = true where id = tests.id('gorevA_bugun');
insert into storage.objects (bucket_id, name) values
  ('submission-photos', tests.yol('ogrenciA', tests.id('teslimA'), 'z1.jpg')),
  ('submission-photos', tests.yol('ogrenciA', tests.id('teslimA'), 'z2.jpg'));
insert into public.submission_photos (id, submission_id, storage_path) values
  ('a3000000-0000-0000-0000-0000000000a1', tests.id('teslimA'), tests.yol('ogrenciA', tests.id('teslimA'), 'z1.jpg')),
  ('a3000000-0000-0000-0000-0000000000a2', tests.id('teslimA'), tests.yol('ogrenciA', tests.id('teslimA'), 'z2.jpg'));

select tests.giris('ogrenciA');
select lives_ok(format('select public.set_task_status(%L, %L)', tests.id('gorevA_bugun'), 'tamamlandi'),
  'fotoğrafı olan zorunlu görev tamamlanır');
select throws_ok(format('delete from public.submission_photos where submission_id = %L', tests.id('teslimA')),
  'YK005', null, 'tüm fotoğrafları birden silmek: YK005');
select lives_ok($$select public.delete_submission_photo('a3000000-0000-0000-0000-0000000000a1')$$,
  'iki fotoğraftan biri silinebilir');
select throws_ok($$select public.delete_submission_photo('a3000000-0000-0000-0000-0000000000a2')$$,
  'YK005', null, 'son fotoğraf silinemez: YK005');
select throws_ok($$delete from public.submission_photos where id = 'a3000000-0000-0000-0000-0000000000a2'$$,
  'YK005', null, 'API''den doğrudan silmede de YK005');
select lives_ok(format('select public.set_task_status(%L, %L)', tests.id('gorevA_bugun'), 'kismen'), 'durum kısmen');
select lives_ok($$select public.delete_submission_photo('a3000000-0000-0000-0000-0000000000a2')$$,
  'durum değişince son fotoğraf silinebilir');
select throws_ok(format('select public.set_task_status(%L, %L)', tests.id('gorevA_bugun'), 'tamamlandi'),
  'YK003', null, 'fotoğrafsız yeniden tamamlanamaz (YK003)');
select tests.cikis();

-- ===========================================================================
-- Koç görünürlüğü (teslimB: koc1'in öğrencisi; teslimC: koc2'nin)
-- ===========================================================================
insert into storage.objects (bucket_id, name) values
  ('submission-photos', tests.yol('ogrenciC', tests.id('teslimC'), 'c1.jpg'));
insert into public.submission_photos (submission_id, storage_path) values
  (tests.id('teslimC'), tests.yol('ogrenciC', tests.id('teslimC'), 'c1.jpg'));

select tests.giris('koc1');
select is(tests.gorunen(format('select 1 from public.submissions where id = %L and minutes = 45 and note = %L', tests.id('teslimB'), 'B notu')),
  1::bigint, 'koç 1 öğrencisinin teslim ayrıntılarını görür');
select is(tests.gorunen(format('select 1 from public.submission_photos where submission_id = %L', tests.id('teslimB'))), 1::bigint,
  'koç 1 öğrencisinin fotoğraf kaydını görür');
select is(tests.gorunen(format('select 1 from storage.objects where name = %L', tests.yol('ogrenciB', tests.id('teslimB'), 'foto1.jpg'))),
  1::bigint, 'koç 1 öğrencisinin fotoğraf dosyasını görür (imzalı URL üretebilir)');
select is(tests.gorunen(format('select 1 from public.submissions where id = %L', tests.id('teslimC'))), 0::bigint,
  'koç 1 başka koçun öğrencisinin teslimini göremez');
select is(tests.gorunen(format('select 1 from public.submission_photos where submission_id = %L', tests.id('teslimC'))), 0::bigint,
  'koç 1 başka koçun öğrencisinin fotoğraf kaydını göremez');
select is(tests.gorunen(format('select 1 from storage.objects where name like %L', tests.id('ogrenciC') || '/%')), 0::bigint,
  'koç 1 başka koçun öğrencisinin dosyasını göremez');
select throws_ok(format('insert into storage.objects (bucket_id, name) values (%L, %L)', 'submission-photos',
    tests.yol('ogrenciB', tests.id('teslimB'), 'koc.jpg')),
  '42501', null, 'koç öğrencisinin klasörüne dosya yükleyemez');
select tests.giris('koc2');
select is(tests.gorunen(format('select 1 from public.submission_photos where submission_id = %L', tests.id('teslimC'))), 1::bigint,
  'koç 2 kendi öğrencisinin fotoğraf kaydını görür');
select is(tests.gorunen(format('select 1 from storage.objects where name like %L', tests.id('ogrenciB') || '/%')), 0::bigint,
  'koç 2, koç 1''in öğrencisinin dosyasını göremez');
select tests.cikis();

-- ===========================================================================
-- Yetim dosyalar
-- ===========================================================================
select tests.giris('ogrenciA');
select throws_ok($$select public.orphan_photo_objects()$$, '42501', null, 'öğrenci yetim dosya listesini çağıramaz');
select tests.giris('koc1');
select throws_ok($$select public.orphan_photo_objects()$$, '42501', null, 'koç yetim dosya listesini çağıramaz');
select tests.cikis();
select is(has_function_privilege('service_role', 'public.orphan_photo_objects(interval)', 'execute'), true,
  'secret key (service_role) yetim dosyaları listeleyebilir');
-- Yalnızca test öğrencisinin dosyalarına bakılır (yerel veritabanında deneme verisi olabilir).
select is((select count(*) from public.orphan_photo_objects() n where n like tests.id('ogrenciA') || '/%'), 0::bigint,
  '1 günden yeni dosyalar listelenmez');
grant usage on schema tests to service_role;
select set_config('role', 'service_role', true);
select is(
  (select array_agg(n order by n) from public.orphan_photo_objects(interval '-1 minute') n where n like tests.id('ogrenciA') || '/%'),
  (select array_agg(x order by x) from unnest(array[
    tests.yol('ogrenciA', 'a2000000-0000-0000-0000-0000000000e1', 'eski-yeni.jpg'),
    tests.yol('ogrenciA', 'a2000000-0000-0000-0000-0000000000e1', 'eski-yetim.jpg'),
    tests.yol('ogrenciA', tests.id('teslimA'), 'z1.jpg'),
    tests.yol('ogrenciA', tests.id('teslimA'), 'z2.jpg')
  ] || array(select tests.yol('ogrenciA', tests.id('teslimA'), 'ek' || g || '.jpg') from generate_series(1, 9) g)) x),
  'kaydı olmayan dosyalar yetim olarak listelenir');
select tests.cikis();

-- ===========================================================================
-- Öğrenci silinince (cascade) son zorunlu fotoğraf kuralı silmeyi engellemez
-- ===========================================================================
insert into public.submission_photos (submission_id, storage_path) values
  (tests.id('teslimA'), tests.yol('ogrenciA', tests.id('teslimA'), 'z1.jpg'));
update public.tasks set status = 'tamamlandi' where id = tests.id('gorevA_bugun');
select is((select status::text from public.tasks where id = tests.id('gorevA_bugun')), 'tamamlandi',
  'zorunlu görev tek fotoğrafla tamamlandı');
select lives_ok(format('delete from auth.users where id = %L', tests.id('ogrenciA')), 'öğrenci silinebilir (cascade)');
select is((select count(*) from public.submission_photos p join public.submissions s on s.id = p.submission_id
           join public.tasks t on t.id = s.task_id where t.student_id = tests.id('ogrenciA')),
  0::bigint, 'öğrencinin fotoğraf kayıtları silindi');
select ok((select count(*) from public.orphan_photo_objects(interval '-1 minute') n where n like tests.id('ogrenciA') || '/%') > 0,
  'silinen öğrencinin depodaki dosyaları yetim listesinde görünür (temizlik betiği siler)');

select * from finish();
rollback;
