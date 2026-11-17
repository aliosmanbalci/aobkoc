-- submissions ve submission_photos: teslim sahipliği, net hesabı, 10 fotoğraf sınırı
begin;
\ir ../fixtures/veri.psql
select no_plan();

-- Şema
select has_table('public', 'submissions', 'submissions tablosu var');
select has_table('public', 'submission_photos', 'submission_photos tablosu var');
select is((select relrowsecurity from pg_class where oid = 'public.submissions'::regclass), true, 'submissions: RLS açık');
select is((select relrowsecurity from pg_class where oid = 'public.submission_photos'::regclass), true, 'submission_photos: RLS açık');

-- Net hesabı (doğru − yanlış / 4)
select is((select net from public.submissions where id = tests.id('teslimA')), 9::numeric, 'net = 10 − 4/4 = 9');
select is((select net from public.submissions where id = tests.id('teslimC')), 18::numeric, 'net = 20 − 8/4 = 18');
select is((select net from public.submissions where id = tests.id('teslimB')), null, 'doğru ve yanlış boşsa net de boş');
select throws_ok($$insert into public.submissions (task_id) values ('$$ || tests.id('gorevA_bugun') || $$')$$,
  '23505', null, 'bir göreve ikinci teslim açılamaz');

-- Görünürlük
select tests.giris('ogrenciA');
select is(tests.gorunen('select 1 from public.submissions'), 1::bigint, 'öğrenci A yalnızca kendi teslimini görür');
select is(tests.gorunen($$select 1 from public.submissions where id = '$$ || tests.id('teslimB') || $$'$$), 0::bigint,
  'öğrenci A öğrenci B''nin teslimini göremez');
select is(tests.gorunen('select 1 from public.submission_photos'), 1::bigint, 'öğrenci A yalnızca kendi fotoğraf kaydını görür');
select is(tests.gorunen($$select 1 from public.submission_photos where id = '$$ || tests.id('fotoB') || $$'$$), 0::bigint,
  'öğrenci A öğrenci B''nin fotoğraf kaydını göremez');
select tests.giris('koc1');
select is(tests.gorunen('select 1 from public.submissions'), 2::bigint, 'koç 1 iki öğrencisinin teslimlerini görür');
select is(tests.gorunen('select 1 from public.submission_photos'), 2::bigint, 'koç 1 öğrencilerinin fotoğraf kayıtlarını görür');
select is(tests.gorunen($$select 1 from public.submissions where id = '$$ || tests.id('teslimC') || $$'$$), 0::bigint,
  'koç 1 başka koçun öğrencisinin teslimini göremez');
select tests.giris('koc2');
select is(tests.gorunen('select 1 from public.submission_photos'), 0::bigint, 'koç 2, koç 1''in öğrencilerinin fotoğraflarını göremez');
select tests.giris('veli');
select is(tests.gorunen('select 1 from public.submissions'), 0::bigint, 'veli teslim göremez (Faz 1)');
select tests.anonim();
select is(tests.gorunen('select 1 from public.submissions'), 0::bigint, 'ziyaretçi teslim göremez');
select is(tests.gorunen('select 1 from public.submission_photos'), 0::bigint, 'ziyaretçi fotoğraf kaydı göremez');

-- Öğrenci teslim ekleme
select tests.giris('ogrenciA');
select lives_ok($$insert into public.submissions (task_id, solved, correct, wrong, blank, minutes)
  values ('$$ || tests.id('gorevA_2gun') || $$', 40, 30, 8, 2, 50)$$,
  'öğrenci 2 gün önceki görevine teslim girebilir');
select throws_ok($$insert into public.submissions (task_id, solved) values ('$$ || tests.id('gorevA_eski') || $$', 10)$$,
  '42501', null, 'öğrenci kilitli (3 gün önceki) göreve teslim giremez');
select throws_ok($$insert into public.submissions (task_id, solved) values ('$$ || tests.id('gorevA_taslak') || $$', 10)$$,
  '42501', null, 'öğrenci taslak haftadaki göreve teslim giremez');
select throws_ok($$insert into public.submissions (task_id, solved) values ('$$ || tests.id('gorevB') || $$', 10)$$,
  '42501', null, 'öğrenci A öğrenci B''nin görevine teslim giremez');

-- Öğrenci teslim güncelleme
select lives_ok($$update public.submissions set correct = 12, wrong = 4, blank = 44 where id = '$$ || tests.id('teslimA') || $$'$$,
  'öğrenci kendi teslimini güncelleyebilir');
update public.submissions set note = 'A yazdı' where id = tests.id('teslimB');
delete from public.submissions where id = tests.id('teslimA');
select tests.cikis();
select is((select net from public.submissions where id = tests.id('teslimA')), 11::numeric, 'güncellemeden sonra net yeniden hesaplandı (12 − 1)');
select is((select note from public.submissions where id = tests.id('teslimB')), 'B notu', 'öğrenci A öğrenci B''nin teslimini değiştiremez');
select is((select count(*) from public.submissions where id = tests.id('teslimA')), 1::bigint, 'öğrenci teslimini silemez');

-- Kilitli göreve ait mevcut teslim güncellenemez
insert into public.submissions (id, task_id, solved) values ('a2000000-0000-0000-0000-000000000099', tests.id('gorevA_eski'), 5);
select tests.giris('ogrenciA');
select throws_ok($$update public.submissions set solved = 50 where id = 'a2000000-0000-0000-0000-000000000099'$$,
  '42501', null, 'öğrenci kilitli göreve ait teslimi güncelleyemez');

-- Koç teslimi yalnızca okur
select tests.giris('koc1');
select throws_ok($$insert into public.submissions (task_id, solved) values ('$$ || tests.id('gorevA_taslak') || $$', 1)$$,
  '42501', null, 'koç teslim ekleyemez');
update public.submissions set correct = 60 where id = tests.id('teslimA');
delete from public.submissions where id = tests.id('teslimA');
select tests.cikis();
select is((select correct from public.submissions where id = tests.id('teslimA')), 12, 'koç öğrencinin teslimini değiştiremez');
select is((select count(*) from public.submissions where id = tests.id('teslimA')), 1::bigint, 'koç teslimi silemez');

-- Fotoğraf kayıtları (satır, depoda var olan bir dosyayı göstermelidir)
insert into storage.objects (bucket_id, name) values
  ('submission-photos', tests.id('ogrenciA') || '/' || tests.id('teslimA') || '/foto2.jpg'),
  ('submission-photos', tests.id('ogrenciA') || '/' || tests.id('teslimA') || '/fazla.jpg');
select tests.giris('ogrenciA');
select lives_ok($$insert into public.submission_photos (submission_id, storage_path)
  values ('$$ || tests.id('teslimA') || $$', '$$ || tests.id('ogrenciA') || '/' || tests.id('teslimA') || $$/foto2.jpg')$$,
  'öğrenci kendi teslimine fotoğraf ekleyebilir');
select throws_ok($$insert into public.submission_photos (submission_id, storage_path)
  values ('$$ || tests.id('teslimB') || $$', 'x/y/z.jpg')$$,
  '42501', null, 'öğrenci A öğrenci B''nin teslimine fotoğraf ekleyemez');
delete from public.submission_photos where id = tests.id('fotoB');
select tests.giris('koc1');
select throws_ok($$insert into public.submission_photos (submission_id, storage_path)
  values ('$$ || tests.id('teslimA') || $$', 'koc/ekledi.jpg')$$,
  '42501', null, 'koç fotoğraf ekleyemez');
delete from public.submission_photos where id = tests.id('fotoA');
select tests.cikis();
select is((select count(*) from public.submission_photos where id = tests.id('fotoB')), 1::bigint, 'öğrenci A öğrenci B''nin fotoğrafını silemez');
select is((select count(*) from public.submission_photos where id = tests.id('fotoA')), 1::bigint, 'koç öğrencinin fotoğrafını silemez');
select tests.giris('ogrenciA');
select lives_ok($$delete from public.submission_photos where id = '$$ || tests.id('fotoA') || $$'$$, 'öğrenci kendi fotoğrafını silebilir');
select tests.cikis();
select is((select count(*) from public.submission_photos where id = tests.id('fotoA')), 0::bigint, 'öğrencinin silme işlemi gerçekleşti');

-- 10 fotoğraf sınırı (teslimA'da şu an 1 fotoğraf var: foto2)
insert into public.submission_photos (submission_id, storage_path)
select tests.id('teslimA'), tests.id('ogrenciA') || '/' || tests.id('teslimA') || '/ek' || g || '.jpg'
from generate_series(1, 9) g;
select is((select count(*) from public.submission_photos where submission_id = tests.id('teslimA')), 10::bigint, 'teslimde 10 fotoğraf var');
select tests.giris('ogrenciA');
select throws_ok($$insert into public.submission_photos (submission_id, storage_path)
  values ('$$ || tests.id('teslimA') || $$', '$$ || tests.id('ogrenciA') || '/' || tests.id('teslimA') || $$/fazla.jpg')$$,
  '23514', null, 'bir teslime 11. fotoğraf eklenemez');

select * from finish();
rollback;
