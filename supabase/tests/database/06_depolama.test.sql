-- Storage: submission-photos bucket'ı ve klasör bazlı erişim
begin;
\ir ../fixtures/veri.psql
select no_plan();

select is((select count(*) from storage.buckets where id = 'submission-photos'), 1::bigint, 'submission-photos bucket''ı var');
select is((select public from storage.buckets where id = 'submission-photos'), false, 'bucket herkese açık değil');

-- Öğrenci
select tests.giris('ogrenciA');
select is(tests.gorunen($$select 1 from storage.objects where bucket_id = 'submission-photos'$$), 1::bigint,
  'öğrenci A yalnızca kendi klasöründeki fotoğrafı görür');
select is(tests.gorunen($$select 1 from storage.objects where name like '$$ || tests.id('ogrenciB') || $$/%'$$), 0::bigint,
  'öğrenci A öğrenci B''nin fotoğrafını göremez');
select lives_ok($$insert into storage.objects (bucket_id, name)
  values ('submission-photos', '$$ || tests.id('ogrenciA') || '/' || tests.id('teslimA') || $$/foto2.jpg')$$,
  'öğrenci kendi klasörüne fotoğraf yükleyebilir');
select throws_ok($$insert into storage.objects (bucket_id, name)
  values ('submission-photos', '$$ || tests.id('ogrenciB') || '/' || tests.id('teslimB') || $$/sahte.jpg')$$,
  '42501', null, 'öğrenci A öğrenci B''nin klasörüne yükleme yapamaz');
delete from storage.objects where name = tests.id('ogrenciB') || '/' || tests.id('teslimB') || '/foto1.jpg';
select tests.cikis();
select is((select count(*) from storage.objects where name = tests.id('ogrenciB') || '/' || tests.id('teslimB') || '/foto1.jpg'),
  1::bigint, 'öğrenci A öğrenci B''nin fotoğrafını silemez');
select tests.giris('ogrenciA');
select lives_ok($$delete from storage.objects where name = '$$ || tests.id('ogrenciA') || '/' || tests.id('teslimA') || $$/foto2.jpg'$$,
  'öğrenci kendi fotoğrafını silebilir');
select tests.cikis();
select is((select count(*) from storage.objects where name = tests.id('ogrenciA') || '/' || tests.id('teslimA') || '/foto2.jpg'),
  0::bigint, 'öğrencinin silme işlemi gerçekleşti');

-- Koç
select tests.giris('koc1');
select is(tests.gorunen($$select 1 from storage.objects where bucket_id = 'submission-photos'$$), 2::bigint,
  'koç 1 iki öğrencisinin fotoğraflarını görür');
select throws_ok($$insert into storage.objects (bucket_id, name)
  values ('submission-photos', '$$ || tests.id('ogrenciA') || '/' || tests.id('teslimA') || $$/koc.jpg')$$,
  '42501', null, 'koç öğrencinin klasörüne yükleme yapamaz');
delete from storage.objects where name = tests.id('ogrenciA') || '/' || tests.id('teslimA') || '/foto1.jpg';
select tests.giris('koc2');
select is(tests.gorunen($$select 1 from storage.objects where bucket_id = 'submission-photos'$$), 0::bigint,
  'koç 2, koç 1''in öğrencilerinin fotoğraflarını göremez');
select tests.cikis();
select is((select count(*) from storage.objects where name = tests.id('ogrenciA') || '/' || tests.id('teslimA') || '/foto1.jpg'),
  1::bigint, 'koç öğrencinin fotoğrafını silemez');

-- Veli ve ziyaretçi
select tests.giris('veli');
select is(tests.gorunen($$select 1 from storage.objects where bucket_id = 'submission-photos'$$), 0::bigint, 'veli fotoğraf göremez');
select tests.anonim();
select is(tests.gorunen($$select 1 from storage.objects where bucket_id = 'submission-photos'$$), 0::bigint, 'ziyaretçi fotoğraf göremez');

select * from finish();
rollback;
