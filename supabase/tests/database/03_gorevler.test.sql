-- tasks: görünürlük, öğrencinin yalnızca durum değiştirmesi, 2 gün kilidi, doğrulamalar
begin;
\ir ../fixtures/veri.psql
select no_plan();

-- Şema
select has_table('public', 'tasks', 'tasks tablosu var');
select is((select relrowsecurity from pg_class where oid = 'public.tasks'::regclass), true, 'tasks: RLS açık');
select is((select status::text from public.tasks where id = tests.id('gorevA_bugun')), 'bekliyor', 'görev varsayılan olarak bekliyor durumunda');
select is((select review_status from public.tasks where id = tests.id('gorevA_bugun')), null, 'görevin inceleme durumu başta boş');
select is((select photo_required from public.tasks where id = tests.id('gorevA_bugun')), false, 'fotoğraf zorunluluğu varsayılan kapalı');

-- Görünürlük: öğrenci
select tests.giris('ogrenciA');
select is(tests.gorunen('select 1 from public.tasks'), 3::bigint, 'öğrenci A yalnızca yayınlanmış haftasındaki 3 görevini görür');
select is(tests.gorunen($$select 1 from public.tasks where id = '$$ || tests.id('gorevA_taslak') || $$'$$), 0::bigint,
  'öğrenci A taslak haftadaki görevi göremez');
select is(tests.gorunen($$select 1 from public.tasks where student_id = '$$ || tests.id('ogrenciB') || $$'$$), 0::bigint,
  'öğrenci A öğrenci B''nin görevlerini göremez');
select is(tests.gorunen($$select 1 from public.tasks where student_id = '$$ || tests.id('ogrenciC') || $$'$$), 0::bigint,
  'öğrenci A öğrenci C''nin görevlerini göremez');

-- Görünürlük: koç, veli, anonim
select tests.giris('koc1');
select is(tests.gorunen('select 1 from public.tasks'), 5::bigint, 'koç 1 öğrencilerinin taslak dahil 5 görevini görür');
select is(tests.gorunen($$select 1 from public.tasks where id = '$$ || tests.id('gorevC') || $$'$$), 0::bigint,
  'koç 1 başka koçun öğrencisinin görevini göremez');
select tests.giris('veli');
select is(tests.gorunen('select 1 from public.tasks'), 0::bigint, 'veli görev göremez (Faz 1)');
select tests.anonim();
select is(tests.gorunen('select 1 from public.tasks'), 0::bigint, 'ziyaretçi görev göremez');

-- Öğrenci: ekleme ve silme yok
select tests.giris('ogrenciA');
select throws_ok($$insert into public.tasks (week_id, student_id, date, subject, description)
  values ('$$ || tests.id('haftaA') || $$', auth.uid(), '$$ || tests.bugun() || $$', 'Matematik', 'kendim ekledim')$$,
  '42501', null, 'öğrenci kendine görev ekleyemez');
delete from public.tasks where id = tests.id('gorevA_bugun');
select tests.cikis();
select is((select count(*) from public.tasks where id = tests.id('gorevA_bugun')), 1::bigint, 'öğrenci görevini silemez');

-- Öğrenci: yalnızca durum
select tests.giris('ogrenciA');
select lives_ok($$update public.tasks set status = 'tamamlandi' where id = '$$ || tests.id('gorevA_bugun') || $$'$$,
  'öğrenci bugünkü görevini tamamlandı yapabilir');
select throws_ok($$update public.tasks set subject = 'Kolay ders' where id = '$$ || tests.id('gorevA_bugun') || $$'$$,
  '42501', null, 'öğrenci görevin dersini değiştiremez');
select throws_ok($$update public.tasks set target_questions = 5 where id = '$$ || tests.id('gorevA_bugun') || $$'$$,
  '42501', null, 'öğrenci hedef soru sayısını değiştiremez');
select throws_ok($$update public.tasks set date = '$$ || (tests.bugun() + 1) || $$' where id = '$$ || tests.id('gorevA_bugun') || $$'$$,
  '42501', null, 'öğrenci görevin gününü değiştiremez');
select throws_ok($$update public.tasks set photo_required = true where id = '$$ || tests.id('gorevA_bugun') || $$'$$,
  '42501', null, 'öğrenci fotoğraf zorunluluğunu değiştiremez');
select throws_ok($$update public.tasks set review_status = 'onaylandi' where id = '$$ || tests.id('gorevA_bugun') || $$'$$,
  '42501', null, 'öğrenci kendi görevini onaylayamaz');
select throws_ok($$update public.tasks set status = 'kismen', description = 'değişti' where id = '$$ || tests.id('gorevA_bugun') || $$'$$,
  '42501', null, 'durumla birlikte başka alan da değişirse işlem reddedilir');

-- 2 gün kilidi
select lives_ok($$update public.tasks set status = 'kismen' where id = '$$ || tests.id('gorevA_2gun') || $$'$$,
  'öğrenci 2 gün önceki görevini hâlâ işaretleyebilir');
select throws_ok($$update public.tasks set status = 'tamamlandi' where id = '$$ || tests.id('gorevA_eski') || $$'$$,
  '42501', null, 'öğrenci 3 gün önceki görevi işaretleyemez (kilitli)');

-- Başka öğrencinin görevi (sessizce 0 satır)
update public.tasks set status = 'tamamlandi' where id = tests.id('gorevB');
update public.tasks set status = 'tamamlandi' where id = tests.id('gorevA_taslak');
select tests.cikis();
select is((select status::text from public.tasks where id = tests.id('gorevA_bugun')), 'tamamlandi', 'öğrencinin durum değişikliği kaydedildi');
select is((select subject from public.tasks where id = tests.id('gorevA_bugun')), 'Matematik', 'görevin dersi değişmedi');
select is((select status::text from public.tasks where id = tests.id('gorevA_eski')), 'bekliyor', 'kilitli görevin durumu değişmedi');
select is((select status::text from public.tasks where id = tests.id('gorevB')), 'bekliyor', 'öğrenci A öğrenci B''nin görevini değiştiremez');
select is((select status::text from public.tasks where id = tests.id('gorevA_taslak')), 'bekliyor', 'öğrenci taslak haftadaki görevi değiştiremez');

-- Koç
select tests.giris('koc1');
select lives_ok($$insert into public.tasks (week_id, student_id, date, subject, description)
  values ('$$ || tests.id('haftaA') || $$', '$$ || tests.id('ogrenciA') || $$', '$$ || tests.bugun() || $$', 'Geometri', 'Üçgenler')$$,
  'koç yalnızca ders ve açıklamayla görev ekleyebilir');
select lives_ok($$update public.tasks set status = 'kismen' where id = '$$ || tests.id('gorevA_eski') || $$'$$,
  'koç eski görevin durumunu da değiştirebilir');
select lives_ok($$update public.tasks set subject = 'Geometri', review_status = 'tekrar_et' where id = '$$ || tests.id('gorevA_eski') || $$'$$,
  'koç eski görev dahil her alanı değiştirebilir ve inceleme durumu verebilir');
select lives_ok($$delete from public.tasks where id = '$$ || tests.id('gorevA_taslak') || $$'$$, 'koç görev silebilir');

-- Doğrulamalar (23514)
select throws_ok($$insert into public.tasks (week_id, student_id, date, subject, description)
  values ('$$ || tests.id('haftaA') || $$', '$$ || tests.id('ogrenciA') || $$', '$$ || (tests.bugun() + 4) || $$', 'Fizik', 'hafta dışı')$$,
  '23514', null, 'haftanın 7 günü dışındaki bir tarihe görev eklenemez (sonra)');
select throws_ok($$insert into public.tasks (week_id, student_id, date, subject, description)
  values ('$$ || tests.id('haftaA') || $$', '$$ || tests.id('ogrenciA') || $$', '$$ || (tests.bugun() - 4) || $$', 'Fizik', 'hafta dışı')$$,
  '23514', null, 'haftanın 7 günü dışındaki bir tarihe görev eklenemez (önce)');
select throws_ok($$update public.tasks set date = '$$ || (tests.bugun() + 10) || $$' where id = '$$ || tests.id('gorevA_bugun') || $$'$$,
  '23514', null, 'görev sürüklenirken de hafta dışına taşınamaz');
select throws_ok($$insert into public.tasks (week_id, student_id, date, subject, description)
  values ('$$ || tests.id('haftaA') || $$', '$$ || tests.id('ogrenciB') || $$', '$$ || tests.bugun() || $$', 'Fizik', 'yanlış öğrenci')$$,
  '23514', null, 'görevin öğrencisi haftanın öğrencisiyle aynı olmalı');

-- Başka koç
select tests.giris('koc2');
select throws_ok($$insert into public.tasks (week_id, student_id, date, subject, description)
  values ('$$ || tests.id('haftaA') || $$', '$$ || tests.id('ogrenciA') || $$', '$$ || tests.bugun() || $$', 'Fizik', 'koç 2')$$,
  '42501', null, 'koç 2, koç 1''in öğrencisine görev ekleyemez');
update public.tasks set subject = 'koç 2 yazdı' where id = tests.id('gorevB');
delete from public.tasks where id = tests.id('gorevB');
select tests.cikis();
select is((select subject from public.tasks where id = tests.id('gorevB')), 'Biyoloji', 'koç 2 başka koçun görevini değiştiremez');
select is((select count(*) from public.tasks where id = tests.id('gorevB')), 1::bigint, 'koç 2 başka koçun görevini silemez');
select is((select review_status::text from public.tasks where id = tests.id('gorevA_eski')), 'tekrar_et', 'koçun inceleme kararı kaydedildi');

select * from finish();
rollback;
