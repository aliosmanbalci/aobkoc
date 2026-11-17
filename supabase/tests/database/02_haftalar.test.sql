-- weeks ve week_coach_notes: taslak gizliliği, koçun özel notları
begin;
\ir ../fixtures/veri.psql
select no_plan();

-- Şema
select has_table('public', 'weeks', 'weeks tablosu var');
select has_table('public', 'week_coach_notes', 'week_coach_notes tablosu var');
select hasnt_column('public', 'weeks', 'coach_notes', 'weeks tablosunda coach_notes sütunu yok (özel not ayrı tabloda)');
select is((select relrowsecurity from pg_class where oid = 'public.weeks'::regclass), true, 'weeks: RLS açık');
select is((select relrowsecurity from pg_class where oid = 'public.week_coach_notes'::regclass), true, 'week_coach_notes: RLS açık');
select tests.cikis();
select throws_ok($$insert into public.weeks (student_id, start_date) values ('$$ || tests.id('ogrenciA') || $$', '$$ || (tests.bugun() - 3) || $$')$$,
  '23505', null, 'aynı öğrenci için aynı başlangıç tarihli ikinci hafta açılamaz');

-- weeks görünürlük: öğrenci
select tests.giris('ogrenciA');
select is(tests.gorunen('select 1 from public.weeks'), 1::bigint, 'öğrenci A yalnızca kendi yayınlanmış haftasını görür');
select is(tests.gorunen($$select 1 from public.weeks where id = '$$ || tests.id('haftaA2') || $$'$$), 0::bigint,
  'öğrenci A kendi taslak haftasını göremez');
select is(tests.gorunen($$select 1 from public.weeks where id = '$$ || tests.id('haftaB') || $$'$$), 0::bigint,
  'öğrenci A öğrenci B''nin haftasını göremez');
select is(tests.gorunen($$select 1 from public.weeks where id = '$$ || tests.id('haftaC') || $$'$$), 0::bigint,
  'öğrenci A öğrenci C''nin haftasını göremez');

-- weeks görünürlük: koç
select tests.giris('koc1');
select is(tests.gorunen('select 1 from public.weeks'), 3::bigint, 'koç 1 öğrencilerinin taslak ve yayınlanmış haftalarını görür');
select is(tests.gorunen($$select 1 from public.weeks where id = '$$ || tests.id('haftaC') || $$'$$), 0::bigint,
  'koç 1 başka koçun öğrencisinin haftasını göremez');
select tests.giris('koc2');
select is(tests.gorunen('select 1 from public.weeks'), 1::bigint, 'koç 2 yalnızca kendi öğrencisinin haftasını görür');

-- weeks görünürlük: veli, anonim
select tests.giris('veli');
select is(tests.gorunen('select 1 from public.weeks'), 0::bigint, 'veli hiçbir hafta göremez (Faz 1)');
select tests.anonim();
select is(tests.gorunen('select 1 from public.weeks'), 0::bigint, 'giriş yapmamış ziyaretçi hafta göremez');

-- weeks yazma: öğrenci
select tests.giris('ogrenciA');
select throws_ok($$insert into public.weeks (student_id, start_date) values (auth.uid(), '2030-01-07')$$, '42501', null,
  'öğrenci kendine hafta açamaz');
update public.weeks set status = 'published' where id = tests.id('haftaA2');
update public.weeks set goals = 'değişti' where id = tests.id('haftaA');
delete from public.weeks where id = tests.id('haftaA');
select tests.cikis();
select is((select status::text from public.weeks where id = tests.id('haftaA2')), 'draft', 'öğrenci taslak haftayı yayınlayamaz');
select is((select goals from public.weeks where id = tests.id('haftaA')), 'A hedefleri', 'öğrenci haftalık hedefleri değiştiremez');
select is((select count(*) from public.weeks where id = tests.id('haftaA')), 1::bigint, 'öğrenci haftasını silemez');

-- weeks yazma: koç
select tests.giris('koc1');
select lives_ok($$insert into public.weeks (student_id, start_date) values ('$$ || tests.id('ogrenciA') || $$', '2030-01-07')$$,
  'koç kendi öğrencisine hafta açabilir');
select lives_ok($$update public.weeks set status = 'published' where id = '$$ || tests.id('haftaA2') || $$'$$,
  'koç taslak haftayı yayınlayabilir');
select tests.giris('koc2');
select throws_ok($$insert into public.weeks (student_id, start_date) values ('$$ || tests.id('ogrenciA') || $$', '2030-02-04')$$,
  '42501', null, 'koç 2, koç 1''in öğrencisine hafta açamaz');
update public.weeks set goals = 'koç 2 yazdı' where id = tests.id('haftaB');
delete from public.weeks where id = tests.id('haftaB');
select tests.cikis();
select is((select status::text from public.weeks where id = tests.id('haftaA2')), 'published', 'koçun yayınlama işlemi kaydedildi');
select is((select goals from public.weeks where id = tests.id('haftaB')), 'B hedefleri', 'koç 2 başka koçun haftasını değiştiremez');
select is((select count(*) from public.weeks where id = tests.id('haftaB')), 1::bigint, 'koç 2 başka koçun haftasını silemez');

-- week_coach_notes: öğrenci hiçbir koşulda göremez
select tests.giris('ogrenciA');
select is(tests.gorunen('select 1 from public.week_coach_notes'), 0::bigint,
  'öğrenci A kendi yayınlanmış haftasının özel notunu bile göremez');
select throws_ok($$insert into public.week_coach_notes (week_id, body) values ('$$ || tests.id('haftaA2') || $$', 'x')$$,
  '42501', null, 'öğrenci koç notu ekleyemez');
update public.week_coach_notes set body = 'öğrenci yazdı' where id = tests.id('notA');
select tests.giris('ogrenciB');
select is(tests.gorunen('select 1 from public.week_coach_notes'), 0::bigint, 'öğrenci B de koç notlarını göremez');
select tests.giris('veli');
select is(tests.gorunen('select 1 from public.week_coach_notes'), 0::bigint, 'veli koç notlarını göremez');
select tests.anonim();
select is(tests.gorunen('select 1 from public.week_coach_notes'), 0::bigint, 'ziyaretçi koç notlarını göremez');
select tests.cikis();
select is((select body from public.week_coach_notes where id = tests.id('notA')), 'A için özel not', 'öğrenci koç notunu değiştiremez');

-- week_coach_notes: koç
select tests.giris('koc1');
select is(tests.gorunen('select 1 from public.week_coach_notes'), 2::bigint, 'koç 1 öğrencilerinin notlarını görür');
select lives_ok($$update public.week_coach_notes set body = 'güncellendi' where id = '$$ || tests.id('notA') || $$'$$,
  'koç kendi notunu güncelleyebilir');
select lives_ok($$insert into public.week_coach_notes (week_id, body) values ('$$ || tests.id('haftaA2') || $$', 'yeni not')$$,
  'koç not ekleyebilir');
select tests.giris('koc2');
select is(tests.gorunen('select 1 from public.week_coach_notes'), 0::bigint, 'koç 2, koç 1''in notlarını göremez');
select throws_ok($$insert into public.week_coach_notes (week_id, body) values ('$$ || tests.id('haftaB') || $$', 'x')$$,
  '42501', null, 'koç 2, koç 1''in öğrencisinin haftasına not ekleyemez');
select tests.cikis();
select is((select body from public.week_coach_notes where id = tests.id('notA')), 'güncellendi', 'koçun not güncellemesi kaydedildi');

select * from finish();
rollback;
