-- Bildirimler I: web push abonelikleri (push_subscriptions) ve bildirilen olaylar (notification_events).
-- Kişi yalnızca kendi aboneliğini ekler/görür/siler; anon'un yetkisi yok; olay kaydına kullanıcı hiç erişemez;
-- öğrenci silinince ikisi de cascade ile gider.
begin;
\ir ../fixtures/veri.psql
select no_plan();

-- ===========================================================================
-- Şema ve yetkiler
-- ===========================================================================
select has_table('public', 'push_subscriptions', 'push_subscriptions tablosu var');
select has_table('public', 'notification_events', 'notification_events tablosu var');
select is((select relrowsecurity from pg_class where oid = 'public.push_subscriptions'::regclass), true,
  'push_subscriptions: RLS açık');
select is((select relrowsecurity from pg_class where oid = 'public.notification_events'::regclass), true,
  'notification_events: RLS açık');

select is(has_table_privilege('anon', 'public.push_subscriptions', 'select'), false, 'anon abonelik okuyamaz');
select is(has_table_privilege('anon', 'public.push_subscriptions', 'insert'), false, 'anon abonelik ekleyemez');
select is(has_table_privilege('anon', 'public.push_subscriptions', 'delete'), false, 'anon abonelik silemez');
select is(has_table_privilege('authenticated', 'public.push_subscriptions', 'update'), false,
  'abonelik API''den güncellenemez');
select is(has_function_privilege('anon', 'public.save_push_subscription(text, text, text)', 'execute'), false,
  'anon abonelik kaydedemez (fonksiyon)');

select is(has_table_privilege('authenticated', 'public.notification_events', 'select'), false,
  'giriş yapmış kullanıcı olay kaydını okuyamaz');
select is(has_table_privilege('authenticated', 'public.notification_events', 'insert'), false,
  'giriş yapmış kullanıcı olay kaydı ekleyemez');
select is(has_table_privilege('anon', 'public.notification_events', 'select'), false, 'anon olay kaydını okuyamaz');

-- ===========================================================================
-- Ekleme ve görme
-- ===========================================================================
select tests.giris('ogrenciA');
select lives_ok(
  $$ select public.save_push_subscription('https://push.example/a1', 'p256-a1', 'auth-a1') $$,
  'A kendi aboneliğini kaydeder (fonksiyon)');
select lives_ok(
  $$ insert into public.push_subscriptions (endpoint, p256dh, auth) values ('https://push.example/a2', 'p', 'a') $$,
  'A doğrudan kendi adına ekler (user_id varsayılan)');
select is((select count(*) from public.push_subscriptions), 2::bigint, 'A kendi iki aboneliğini görür');
select throws_ok(
  format($$ insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
            values (%L, 'https://push.example/sahte', 'p', 'a') $$, tests.id('ogrenciB')),
  '42501', null, 'A başkası adına abonelik ekleyemez');
select throws_ok(
  $$ select public.save_push_subscription('http://push.example/duz', 'p', 'a') $$,
  '23514', null, 'https olmayan adres reddedilir');
select throws_ok(
  $$ select public.save_push_subscription('https://push.example/bos', '', 'a') $$,
  '23514', null, 'boş anahtar reddedilir');

select tests.giris('ogrenciB');
select lives_ok(
  $$ select public.save_push_subscription('https://push.example/b1', 'p256-b1', 'auth-b1') $$,
  'B kendi aboneliğini kaydeder');
select is((select count(*) from public.push_subscriptions), 1::bigint, 'B yalnızca kendi aboneliğini görür');
select is(tests.gorunen($$ select 1 from public.push_subscriptions where endpoint like 'https://push.example/a%' $$),
  0::bigint, 'B, A''nın aboneliklerini göremez');

-- B, A'nın aboneliğini silemez (RLS: 0 satır)
select lives_ok($$ delete from public.push_subscriptions where endpoint = 'https://push.example/a1' $$,
  'B''nin silme denemesi hata vermez');
select tests.cikis();
select is((select count(*) from public.push_subscriptions where endpoint = 'https://push.example/a1'), 1::bigint,
  'A''nın aboneliği B tarafından silinmedi');

-- Koç da öğrencisinin aboneliğini göremez
select tests.giris('koc1');
select is(tests.gorunen('select 1 from public.push_subscriptions'), 0::bigint, 'koç öğrencisinin aboneliğini göremez');
select tests.cikis();

-- ===========================================================================
-- Aynı cihaz başka hesaba geçerse kayıt taşınır (eski kişiye gitmesin)
-- ===========================================================================
select tests.giris('ogrenciB');
select lives_ok(
  $$ select public.save_push_subscription('https://push.example/a2', 'p256-yeni', 'auth-yeni') $$,
  'B, A''nın kayıtlı olduğu cihazda bildirimi açar');
select is((select count(*) from public.push_subscriptions), 2::bigint, 'cihaz artık B''de');
select tests.cikis();
select is((select user_id from public.push_subscriptions where endpoint = 'https://push.example/a2'),
  tests.id('ogrenciB'), 'cihazın kaydı B''ye taşındı');
select is((select p256dh from public.push_subscriptions where endpoint = 'https://push.example/a2'),
  'p256-yeni', 'anahtarlar yenilendi');

-- ===========================================================================
-- Kişi kendi aboneliğini siler (çıkışta)
-- ===========================================================================
select tests.giris('ogrenciB');
select lives_ok($$ delete from public.push_subscriptions where endpoint = 'https://push.example/a2' $$,
  'B kendi aboneliğini siler');
select tests.cikis();
select is((select count(*) from public.push_subscriptions where endpoint = 'https://push.example/a2'), 0::bigint,
  'abonelik silindi');

-- ===========================================================================
-- En fazla 10 cihaz
-- ===========================================================================
select tests.giris('ogrenciB');
select lives_ok(
  $$ select public.save_push_subscription('https://push.example/b-' || i, 'p', 'a') from generate_series(1, 12) i $$,
  'B 12 cihaz kaydeder');
select is((select count(*) from public.push_subscriptions), 10::bigint, 'en fazla 10 abonelik kalır');
select tests.cikis();

-- ===========================================================================
-- Giriş yapmamış ziyaretçi
-- ===========================================================================
select tests.anonim();
select throws_ok($$ select public.save_push_subscription('https://push.example/anon', 'p', 'a') $$,
  '42501', null, 'anon abonelik kaydedemez');
select is(tests.gorunen('select 1 from public.push_subscriptions'), 0::bigint, 'anon abonelik göremez');
select tests.cikis();

-- ===========================================================================
-- Olay kaydı: kullanıcı erişemez; tekil anahtar
-- ===========================================================================
insert into public.notification_events (recipient_id, event_key)
values (tests.id('ogrenciA'), 'hafta_yayini:' || tests.id('haftaA'));
select throws_ok(
  format($$ insert into public.notification_events (recipient_id, event_key) values (%L, %L) $$,
    tests.id('ogrenciA'), 'hafta_yayini:' || tests.id('haftaA')),
  '23505', null, 'aynı olay iki kez kaydedilemez');

select tests.giris('ogrenciA');
select is(tests.gorunen('select 1 from public.notification_events'), 0::bigint, 'öğrenci olay kaydını göremez');
select throws_ok(
  format($$ insert into public.notification_events (recipient_id, event_key) values (%L, 'x') $$, tests.id('ogrenciA')),
  '42501', null, 'öğrenci olay kaydı ekleyemez');
select tests.giris('koc1');
select is(tests.gorunen('select 1 from public.notification_events'), 0::bigint, 'koç olay kaydını göremez');
select tests.cikis();

-- ===========================================================================
-- Öğrenci silinince abonelikleri ve olay kayıtları gider
-- ===========================================================================
select lives_ok(format('delete from auth.users where id = %L', tests.id('ogrenciA')), 'A silinir');
select is((select count(*) from public.push_subscriptions where user_id = tests.id('ogrenciA')), 0::bigint,
  'A''nın abonelikleri silindi');
select is((select count(*) from public.notification_events where recipient_id = tests.id('ogrenciA')), 0::bigint,
  'A''nın olay kayıtları silindi');
select is((select count(*) from public.push_subscriptions where user_id = tests.id('ogrenciB')), 10::bigint,
  'B''nin abonelikleri yerinde');

select * from finish();
rollback;
