-- consents: KVKK onay kayıtları
begin;
\ir ../fixtures/veri.psql
select no_plan();

-- Şema
select has_table('public', 'consents', 'consents tablosu var');
select is((select relrowsecurity from pg_class where oid = 'public.consents'::regclass), true, 'consents: RLS açık');

-- Öğrenci kendi adına onay ekler
select tests.giris('ogrenciA');
select lives_ok($$insert into public.consents (version, explicit_consent, is_minor, parent_consent)
  values ('test-1', true, false, false)$$,
  'öğrenci kendi adına onay ekleyebilir (user_id varsayılan olarak kendisi)');
select is((select user_id from public.consents limit 1), tests.id('ogrenciA'),
  'onayın user_id''si giriş yapan öğrencidir');
select lives_ok($$insert into public.consents (version, explicit_consent, is_minor, parent_consent)
  values ('test-2', true, true, true)$$,
  '18 yaş altı öğrenci veli onayıyla onay ekleyebilir');

-- Doğrulamalar (23514)
select throws_ok($$insert into public.consents (version, explicit_consent, is_minor) values ('test', false, false)$$,
  '23514', null, 'açık rıza verilmeden onay kaydı açılamaz');
select throws_ok($$insert into public.consents (version, explicit_consent, is_minor, parent_consent) values ('test', true, true, false)$$,
  '23514', null, '18 yaş altında veli onayı olmadan kayıt açılamaz');
select throws_ok($$insert into public.consents (version, explicit_consent, is_minor) values ('  ', true, false)$$,
  '23514', null, 'metin sürümü boş olamaz');

-- Başkası adına ekleme (42501)
select throws_ok($$insert into public.consents (user_id, version, explicit_consent, is_minor)
  values ('$$ || tests.id('ogrenciB') || $$', 'test', true, false)$$,
  '42501', null, 'öğrenci başka öğrenci adına onay ekleyemez');
select tests.giris('koc1');
select throws_ok($$insert into public.consents (user_id, version, explicit_consent, is_minor)
  values ('$$ || tests.id('ogrenciA') || $$', 'test', true, false)$$,
  '42501', null, 'koç öğrencisi adına onay ekleyemez');

-- Değiştirme ve silme (42501)
select tests.giris('ogrenciA');
select throws_ok($$update public.consents set explicit_consent = true$$, '42501', null,
  'öğrenci kendi onayını değiştiremez');
select throws_ok($$delete from public.consents$$, '42501', null, 'öğrenci kendi onayını silemez');
select tests.giris('koc1');
select throws_ok($$delete from public.consents$$, '42501', null, 'koç onay silemez');

-- Görünürlük
select tests.cikis();
insert into public.consents (user_id, version, explicit_consent, is_minor) values
  (tests.id('ogrenciB'), 'test-1', true, false),
  (tests.id('ogrenciC'), 'test-1', true, false);

select tests.giris('ogrenciA');
select is(tests.gorunen('select 1 from public.consents'), 2::bigint, 'öğrenci A yalnızca kendi 2 onayını görür');
select tests.giris('ogrenciB');
select is(tests.gorunen('select 1 from public.consents'), 1::bigint, 'öğrenci B yalnızca kendi onayını görür');
select tests.giris('koc1');
select is(tests.gorunen('select 1 from public.consents'), 3::bigint, 'koç 1 kendi öğrencilerinin (A ve B) onaylarını görür');
select is(tests.gorunen($$select 1 from public.consents where user_id = '$$ || tests.id('ogrenciC') || $$'$$), 0::bigint,
  'koç 1 başka koçun öğrencisinin onayını göremez');
select tests.giris('koc2');
select is(tests.gorunen('select 1 from public.consents'), 1::bigint, 'koç 2 yalnızca öğrenci C''nin onayını görür');
select tests.giris('veli');
select is(tests.gorunen('select 1 from public.consents'), 0::bigint, 'veli hiçbir onayı göremez');
select tests.anonim();
select is(tests.gorunen('select 1 from public.consents'), 0::bigint, 'giriş yapmamış ziyaretçi hiçbir onayı göremez');
select throws_ok($$insert into public.consents (user_id, version, explicit_consent, is_minor)
  values ('$$ || tests.id('ogrenciA') || $$', 'test', true, false)$$,
  '42501', null, 'giriş yapmamış ziyaretçi onay ekleyemez');

-- Kullanıcı silinince onayları da silinir
select tests.cikis();
delete from auth.users where id = tests.id('ogrenciC');
select is((select count(*) from public.consents where user_id = tests.id('ogrenciC')), 0::bigint,
  'öğrenci silinince onay kayıtları da silinir');

select * from finish();
rollback;
