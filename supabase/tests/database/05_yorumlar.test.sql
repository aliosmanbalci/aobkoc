-- comments: görevin öğrencisi ve koçu arasındaki yazışma
begin;
\ir ../fixtures/veri.psql
select no_plan();

-- Şema
select has_table('public', 'comments', 'comments tablosu var');
select is((select relrowsecurity from pg_class where oid = 'public.comments'::regclass), true, 'comments: RLS açık');

-- Görünürlük
select tests.giris('ogrenciA');
select is(tests.gorunen('select 1 from public.comments'), 1::bigint, 'öğrenci A yalnızca kendi görevindeki yorumu görür');
select is(tests.gorunen($$select 1 from public.comments where id = '$$ || tests.id('yorumB') || $$'$$), 0::bigint,
  'öğrenci A öğrenci B''nin görevindeki yorumu göremez');
select tests.giris('koc1');
select is(tests.gorunen('select 1 from public.comments'), 2::bigint, 'koç 1 öğrencilerinin görevlerindeki yorumları görür');
select tests.giris('koc2');
select is(tests.gorunen('select 1 from public.comments'), 0::bigint, 'koç 2, koç 1''in öğrencilerinin yorumlarını göremez');
select tests.giris('veli');
select is(tests.gorunen('select 1 from public.comments'), 0::bigint, 'veli yorum göremez (Faz 1)');
select tests.anonim();
select is(tests.gorunen('select 1 from public.comments'), 0::bigint, 'ziyaretçi yorum göremez');

-- Öğrenci yorum yazma
select tests.giris('ogrenciA');
select lives_ok($$insert into public.comments (task_id, body) values ('$$ || tests.id('gorevA_bugun') || $$', 'Teşekkürler hocam')$$,
  'öğrenci kendi görevine yorum yazabilir (author_id varsayılan olarak kendisi)');
select throws_ok($$insert into public.comments (task_id, body) values ('$$ || tests.id('gorevB') || $$', 'merhaba')$$,
  '42501', null, 'öğrenci A öğrenci B''nin görevine yorum yazamaz');
select throws_ok($$insert into public.comments (task_id, body) values ('$$ || tests.id('gorevA_taslak') || $$', 'erken')$$,
  '42501', null, 'öğrenci taslak haftadaki göreve yorum yazamaz');
select throws_ok($$insert into public.comments (task_id, author_id, body)
  values ('$$ || tests.id('gorevA_bugun') || $$', '$$ || tests.id('koc1') || $$', 'koç adına')$$,
  '42501', null, 'öğrenci başkası adına yorum yazamaz');
select throws_ok($$insert into public.comments (task_id, body) values ('$$ || tests.id('gorevA_bugun') || $$', '')$$,
  '23514', null, 'boş yorum yazılamaz');

-- Öğrenci başkasının yorumunu değiştiremez/silemez
update public.comments set body = 'değiştirildi' where id = tests.id('yorumA');
delete from public.comments where id = tests.id('yorumA');
select tests.cikis();
select is((select body from public.comments where id = tests.id('yorumA')), 'Aferin', 'öğrenci koçun yorumunu değiştiremez');
select is((select author_id from public.comments where task_id = tests.id('gorevA_bugun') and body = 'Teşekkürler hocam'),
  tests.id('ogrenciA'), 'yorumun yazarı otomatik olarak giriş yapan kullanıcı');

-- Koç
select tests.giris('koc1');
select lives_ok($$insert into public.comments (task_id, body) values ('$$ || tests.id('gorevA_taslak') || $$', 'Bu hafta önemli')$$,
  'koç taslak haftadaki göreve de yorum yazabilir');
-- 7. adım: yorum düzenleme yok (güncelleme politikası yok); güncelleme sessizce 0 satır etkiler.
update public.comments set body = 'Çok iyi' where id = tests.id('yorumA');
update public.comments set body = 'koç değiştirdi' where id = tests.id('yorumB');
delete from public.comments where id = tests.id('yorumB');
select tests.giris('koc2');
select throws_ok($$insert into public.comments (task_id, body) values ('$$ || tests.id('gorevA_bugun') || $$', 'yabancı koç')$$,
  '42501', null, 'koç 2, koç 1''in öğrencisinin görevine yorum yazamaz');
select tests.cikis();
select is((select body from public.comments where id = tests.id('yorumA')), 'Aferin', 'koç kendi yorumunu da düzenleyemez (düzenleme yok)');
select is((select body from public.comments where id = tests.id('yorumB')), 'Bitirdim', 'koç öğrencinin yorumunu değiştiremez');
select is((select count(*) from public.comments where id = tests.id('yorumB')), 1::bigint, 'koç öğrencinin yorumunu silemez');

-- Yazan kendi yorumunu silebilir
select tests.giris('ogrenciB');
select lives_ok($$delete from public.comments where id = '$$ || tests.id('yorumB') || $$'$$, 'öğrenci kendi yorumunu silebilir');
select tests.cikis();
select is((select count(*) from public.comments where id = tests.id('yorumB')), 0::bigint, 'öğrencinin silme işlemi gerçekleşti');

select * from finish();
rollback;
