-- profiles: yeni kullanıcı trigger'ı, görünürlük ve rol yükseltme engeli
begin;
\ir ../fixtures/veri.psql
select no_plan();

-- Şema
select has_table('public', 'profiles', 'profiles tablosu var');
select is((select relrowsecurity from pg_class where oid = 'public.profiles'::regclass), true, 'profiles: RLS açık');
select is(public.today_tr(), (now() at time zone 'Europe/Istanbul')::date, 'today_tr() Türkiye saatine göre bugünü döner');

-- Yeni kullanıcı trigger'ı
select is((select role::text from public.profiles where id = tests.id('koc1')), 'coach',
  'app_metadata.role = coach olan kullanıcı koç olur');
select is((select role::text from public.profiles where id = tests.id('ogrenciA')), 'student',
  'app_metadata.role = student olan kullanıcı öğrenci olur');
select is((select coach_id from public.profiles where id = tests.id('ogrenciA')), tests.id('koc1'),
  'öğrencinin koçu app_metadata.coach_id''den gelir');
select is((select full_name from public.profiles where id = tests.id('ogrenciA')), 'Öğrenci A',
  'ad user_metadata.full_name''den gelir');

-- Kullanıcının kendi değiştirebildiği user_metadata ile koç olunamaz
insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
  'sahte@test.local', '{}', json_build_object('role', 'coach', 'coach_id', tests.id('koc1'), 'full_name', 'Sahte')::jsonb, now(), now());
select is((select role::text from public.profiles where id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'), 'student',
  'user_metadata.role = coach yazmak koç yapmaz, varsayılan student olur');
select is((select coach_id from public.profiles where id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'), null,
  'user_metadata.coach_id dikkate alınmaz');

-- app_metadata sonradan yazılınca profil eşitlenir
-- (Auth yönetici API'si kullanıcıyı önce açar, app_metadata'yı ardından UPDATE ile yazar.)
insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('ffffffff-ffff-ffff-ffff-ffffffffffff', '00000000-0000-0000-0000-000000000000', 'authenticated', 'authenticated',
  'davetli@test.local', '{"provider":"email"}', '{"full_name":"Davetli"}', now(), now());
update auth.users
  set raw_app_meta_data = raw_app_meta_data || json_build_object('role', 'student', 'coach_id', tests.id('koc2'))::jsonb
  where id = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
select is((select coach_id from public.profiles where id = 'ffffffff-ffff-ffff-ffff-ffffffffffff'), tests.id('koc2'),
  'app_metadata.coach_id sonradan yazılınca profile geçer');
update auth.users
  set raw_app_meta_data = raw_app_meta_data || '{"role":"coach"}'::jsonb
  where id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee';
select is((select role::text from public.profiles where id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'), 'coach',
  'app_metadata.role sonradan yazılınca profile geçer');
update auth.users
  set raw_user_meta_data = raw_user_meta_data || json_build_object('coach_id', tests.id('koc1'), 'role', 'parent')::jsonb
  where id = 'ffffffff-ffff-ffff-ffff-ffffffffffff';
select is((select role::text || ' ' || coach_id::text from public.profiles where id = 'ffffffff-ffff-ffff-ffff-ffffffffffff'),
  'student ' || tests.id('koc2')::text, 'user_metadata değişikliği rolü ve koçu etkilemez');
select is((select coach_id from public.profiles where id = tests.id('ogrenciA')), tests.id('koc1'),
  'eşitleme diğer profillere dokunmaz');

-- Görünürlük: öğrenci
select tests.giris('ogrenciA');
select is(tests.gorunen('select 1 from public.profiles'), 2::bigint, 'öğrenci A yalnızca kendini ve koçunu görür (2 satır)');
select is(tests.gorunen($$select 1 from public.profiles where id = '$$ || tests.id('ogrenciB') || $$'$$), 0::bigint,
  'öğrenci A aynı koçtaki öğrenci B''yi göremez');
select is(tests.gorunen($$select 1 from public.profiles where id = '$$ || tests.id('ogrenciC') || $$'$$), 0::bigint,
  'öğrenci A başka koçun öğrencisi C''yi göremez');
select is(tests.gorunen($$select 1 from public.profiles where id = '$$ || tests.id('koc1') || $$'$$), 1::bigint,
  'öğrenci A kendi koçunu görür');
select is(tests.gorunen($$select 1 from public.profiles where id = '$$ || tests.id('koc2') || $$'$$), 0::bigint,
  'öğrenci A başka koçu göremez');

-- Görünürlük: koç
select tests.giris('koc1');
select is(tests.gorunen('select 1 from public.profiles'), 3::bigint, 'koç 1 kendini ve iki öğrencisini görür (3 satır)');
select is(tests.gorunen($$select 1 from public.profiles where id = '$$ || tests.id('ogrenciC') || $$'$$), 0::bigint,
  'koç 1 başka koçun öğrencisini göremez');
select is(tests.gorunen($$select 1 from public.profiles where id = '$$ || tests.id('koc2') || $$'$$), 0::bigint,
  'koç 1 diğer koçu göremez');

-- Görünürlük: veli ve anonim
select tests.giris('veli');
select is(tests.gorunen('select 1 from public.profiles'), 1::bigint, 'veli yalnızca kendi profilini görür');
select tests.anonim();
select is(tests.gorunen('select 1 from public.profiles'), 0::bigint, 'giriş yapmamış ziyaretçi hiçbir profili göremez');

-- INSERT / DELETE
select tests.giris('ogrenciA');
select throws_ok($$insert into public.profiles (id, full_name) values (gen_random_uuid(), 'Yeni')$$, '42501', null,
  'öğrenci profil ekleyemez');
select tests.giris('koc1');
select throws_ok($$insert into public.profiles (id, full_name) values (gen_random_uuid(), 'Yeni')$$, '42501', null,
  'koç da doğrudan profil ekleyemez');
delete from public.profiles where id = tests.id('ogrenciA');
select tests.giris('ogrenciA');
delete from public.profiles where id = tests.id('ogrenciA');
select tests.cikis();
select is((select count(*) from public.profiles where id = tests.id('ogrenciA')), 1::bigint,
  'ne koç ne öğrenci profil silebilir');

-- UPDATE: kendi satırı
select tests.giris('ogrenciA');
select lives_ok($$update public.profiles set full_name = 'Öğrenci A Yeni', phone = '5550000000' where id = auth.uid()$$,
  'öğrenci kendi adını ve telefonunu değiştirebilir');
select tests.cikis();
select is((select full_name from public.profiles where id = tests.id('ogrenciA')), 'Öğrenci A Yeni',
  'öğrencinin ad değişikliği kaydedildi');

-- UPDATE: rol yükseltme ve koç değiştirme engeli
select tests.giris('ogrenciA');
select throws_ok($$update public.profiles set role = 'coach' where id = auth.uid()$$, '42501', null,
  'öğrenci kendini koç yapamaz');
select throws_ok($$update public.profiles set coach_id = '$$ || tests.id('koc2') || $$' where id = auth.uid()$$, '42501', null,
  'öğrenci koçunu değiştiremez');
select throws_ok($$update public.profiles set archived = true where id = auth.uid()$$, '42501', null,
  'öğrenci kendini arşivleyemez');

-- UPDATE: başka öğrencinin profili (sessizce 0 satır)
update public.profiles set full_name = 'Ele geçirildi' where id = tests.id('ogrenciB');
update public.profiles set full_name = 'Ele geçirildi' where id = tests.id('koc1');
select tests.cikis();
select is((select full_name from public.profiles where id = tests.id('ogrenciB')), 'Öğrenci B',
  'öğrenci başka öğrencinin profilini değiştiremez');
select is((select full_name from public.profiles where id = tests.id('koc1')), 'Koç Bir',
  'öğrenci koçunun profilini değiştiremez');

-- UPDATE: koç
select tests.giris('koc1');
select lives_ok($$update public.profiles set archived = true, target = 'Tıp' where id = '$$ || tests.id('ogrenciB') || $$'$$,
  'koç kendi öğrencisini arşivleyebilir ve hedefini güncelleyebilir');
select throws_ok($$update public.profiles set coach_id = '$$ || tests.id('koc2') || $$' where id = '$$ || tests.id('ogrenciA') || $$'$$,
  '42501', null, 'koç öğrencinin koçunu değiştiremez');
select throws_ok($$update public.profiles set role = 'coach' where id = '$$ || tests.id('ogrenciA') || $$'$$,
  '42501', null, 'koç öğrencinin rolünü değiştiremez');
update public.profiles set full_name = 'Ele geçirildi' where id = tests.id('ogrenciC');
select tests.cikis();
select is((select archived from public.profiles where id = tests.id('ogrenciB')), true, 'koçun arşivleme işlemi kaydedildi');
select is((select full_name from public.profiles where id = tests.id('ogrenciC')), 'Öğrenci C',
  'koç başka koçun öğrencisini değiştiremez');

select * from finish();
rollback;
