-- Davet / şifre yenileme sayfası: bağlantıdaki koddan hesabın e-postası (public.recovery_link_email).
-- Yalnızca secret key çağırabilir, kodu harcamaz, süresi dolmuş/boş/yanlış kod için null döner.
begin;
\ir ../fixtures/veri.psql
select no_plan();

select has_function('public', 'recovery_link_email', array['text'], 'recovery_link_email var');
select is(has_function_privilege('anon', 'public.recovery_link_email(text)', 'execute'), false,
  'anon koddan e-posta öğrenemez');
select is(has_function_privilege('authenticated', 'public.recovery_link_email(text)', 'execute'), false,
  'giriş yapmış kullanıcı (koç dahil) koddan e-posta öğrenemez');
select is(has_function_privilege('service_role', 'public.recovery_link_email(text)', 'execute'), true,
  'secret key koddan e-postayı okuyabilir');

-- A'ya taze bir bağlantı, B'ye 25 saat önce üretilmiş (süresi dolmuş) bağlantı
update auth.users set recovery_token = 'kodA', recovery_sent_at = now() - interval '1 hour'
  where id = tests.id('ogrenciA');
update auth.users set recovery_token = 'kodB', recovery_sent_at = now() - interval '25 hours'
  where id = tests.id('ogrenciB');

select is(public.recovery_link_email('kodA'), 'a@test.local', 'geçerli kod hesabın e-postasını verir');
select is(public.recovery_link_email('kodA'), 'a@test.local', 'ikinci çağrı da aynı (kod harcanmaz)');
select is((select recovery_token from auth.users where id = tests.id('ogrenciA')), 'kodA',
  'kod okunduktan sonra yerinde duruyor');
select is(public.recovery_link_email('kodB'), null, 'süresi dolmuş (24 saatten eski) kod: null');
select is(public.recovery_link_email('yanlis'), null, 'bilinmeyen kod: null');
select is(public.recovery_link_email(''), null, 'boş kod: null (recovery_token boş olan hesaplar eşleşmez)');
select is(public.recovery_link_email(null), null, 'null kod: null');

-- Yeni bağlantı eskisini geçersiz kılar
update auth.users set recovery_token = 'kodA2', recovery_sent_at = now() where id = tests.id('ogrenciA');
select is(public.recovery_link_email('kodA'), null, 'yerine yenisi üretilmiş eski kod: null');
select is(public.recovery_link_email('kodA2'), 'a@test.local', 'yeni kod e-postayı verir');

-- Giriş yapmış öğrenci API'den çağıramaz
select tests.giris('ogrenciB');
select throws_ok($$ select public.recovery_link_email('kodA2') $$, '42501', null,
  'öğrenci fonksiyonu çağıramaz (42501)');
select tests.cikis();

select * from finish();
rollback;
