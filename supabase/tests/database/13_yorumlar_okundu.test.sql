-- 7. adım: yorumların okundu işareti (mark_comments_read), silme kuralı ve uzunluk sınırı
begin;
\ir ../fixtures/veri.psql
select no_plan();

-- Şema
select has_function('public', 'mark_comments_read', array['uuid'], 'mark_comments_read fonksiyonu var');
select is(has_function_privilege('anon', 'public.mark_comments_read(uuid)', 'execute'), false, 'anon çalıştıramaz');
select is((select count(*) from pg_policies where schemaname = 'public' and tablename = 'comments' and cmd = 'UPDATE'),
  0::bigint, 'yorumlarda güncelleme politikası yok (düzenleme yok, read_at yalnızca fonksiyonla)');

-- Uzunluk
select tests.giris('ogrenciA');
select throws_ok(format('insert into public.comments (task_id, body) values (%L, %L)', tests.id('gorevA_bugun'), repeat('a', 1001)),
  '23514', null, '1000 karakterden uzun yorum yazılamaz');
select lives_ok(format('insert into public.comments (task_id, body) values (%L, %L)', tests.id('gorevA_bugun'), repeat('a', 1000)),
  '1000 karakterlik yorum yazılabilir');

-- Yazar kendi yorumunu okundu gösteremez; alıcı da read_at'i doğrudan yazamaz
select tests.giris('koc1');
update public.comments set read_at = now() where id = tests.id('yorumA');
select tests.giris('ogrenciA');
update public.comments set read_at = now() where id = tests.id('yorumA');
select tests.cikis();
select is((select read_at from public.comments where id = tests.id('yorumA')), null, 'read_at doğrudan güncellenemez');

-- Yazar okundu işaretleyemez (kendi yorumları atlanır)
select tests.giris('koc1');
select is(public.mark_comments_read(tests.id('gorevA_bugun')), 1, 'koç yalnızca öğrencinin yorumunu okundu işaretler');
select tests.cikis();
select is((select read_at from public.comments where id = tests.id('yorumA')), null, 'koçun kendi yorumu okunmadı kaldı');
select isnt((select read_at from public.comments where task_id = tests.id('gorevA_bugun') and author_id = tests.id('ogrenciA')),
  null, 'öğrencinin yorumu okundu');

-- Alıcı (öğrenci) okur
select tests.giris('ogrenciA');
select is(public.mark_comments_read(tests.id('gorevA_bugun')), 1, 'öğrenci koçun yorumunu okundu işaretler');
select is(public.mark_comments_read(tests.id('gorevA_bugun')), 0, 'ikinci çağrı bir şey değiştirmez');
select tests.cikis();
select isnt((select read_at from public.comments where id = tests.id('yorumA')), null, 'koçun yorumu okundu');

-- Başkası işaretleyemez
select tests.giris('ogrenciA');
select throws_ok(format('select public.mark_comments_read(%L)', tests.id('gorevB')), 'P0002', null,
  'öğrenci A, öğrenci B''nin görevindeki yorumları işaretleyemez');
select tests.giris('koc2');
select throws_ok(format('select public.mark_comments_read(%L)', tests.id('gorevB')), 'P0002', null,
  'başka koç işaretleyemez');
select tests.giris('veli');
select throws_ok(format('select public.mark_comments_read(%L)', tests.id('gorevB')), 'P0002', null, 'veli işaretleyemez');
select tests.anonim();
select throws_ok(format('select public.mark_comments_read(%L)', tests.id('gorevB')), '42501', null, 'ziyaretçi çağıramaz');
select tests.cikis();
select is((select read_at from public.comments where id = tests.id('yorumB')), null, 'yorumB okunmadı kaldı');

-- Taslak haftadaki görev: öğrenci göremez, işaretleyemez
select tests.giris('koc1');
select lives_ok(format('insert into public.comments (task_id, body) values (%L, %L)', tests.id('gorevA_taslak'), 'Hazırlan'),
  'koç taslak göreve yorum yazar');
select tests.giris('ogrenciA');
select throws_ok(format('select public.mark_comments_read(%L)', tests.id('gorevA_taslak')), 'P0002', null,
  'öğrenci taslak haftadaki yorumu işaretleyemez');

-- Silme: yazan, yalnızca okunmamışsa
select tests.giris('koc1');
delete from public.comments where id = tests.id('yorumA');
select tests.cikis();
select is((select count(*) from public.comments where id = tests.id('yorumA')), 1::bigint, 'okunmuş yorum silinemez');
select tests.giris('koc1');
select lives_ok(format('delete from public.comments where task_id = %L and body = %L', tests.id('gorevA_taslak'), 'Hazırlan'),
  'okunmamış yorum yazan tarafından silinebilir');
select tests.cikis();
select is((select count(*) from public.comments where task_id = tests.id('gorevA_taslak')), 0::bigint, 'yorum silindi');

-- Koçun özel notu yorum sorgularında yok: öğrenci week_coach_notes'u hiçbir yoldan göremez
select tests.giris('ogrenciA');
select is(tests.gorunen('select 1 from public.week_coach_notes'), 0::bigint, 'öğrenci koçun özel notunu göremez');
select tests.giris('koc2');
select is(tests.gorunen('select 1 from public.week_coach_notes'), 0::bigint, 'başka koç özel notları göremez');

select * from finish();
rollback;
