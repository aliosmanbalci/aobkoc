-- "Öğrenciyi sil" (KVKK): auth kullanıcısı silinince öğrencinin tüm satırları cascade ile gider,
-- mevcut trigger'lar (YK005, guard_week_unpublish, yorum bağı, tekrar kopyası…) bunu engellemez,
-- koçun diğer öğrencilerine ve başka koçun öğrencisine hiçbir şey olmaz. Silme kaydı ve denetim kaydı temizliği.
begin;
\ir ../fixtures/veri.psql
select no_plan();

-- ===========================================================================
-- Şema ve yetkiler
-- ===========================================================================
select has_table('public', 'student_deletions', 'student_deletions tablosu var');
select hasnt_column('public', 'student_deletions', 'student_id', 'silme kaydında öğrenci kimliği yok');
select hasnt_column('public', 'student_deletions', 'full_name', 'silme kaydında öğrenci adı yok');
select is((select relrowsecurity from pg_class where oid = 'public.student_deletions'::regclass), true,
  'student_deletions: RLS açık');
select is(has_table_privilege('anon', 'public.student_deletions', 'select'), false, 'anon silme kayıtlarını okuyamaz');
select is(has_table_privilege('authenticated', 'public.student_deletions', 'update'), false, 'silme kaydı değiştirilemez');
select is(has_table_privilege('authenticated', 'public.student_deletions', 'delete'), false, 'silme kaydı silinemez');

select has_function('public', 'purge_auth_audit_log', array['uuid', 'text'], 'purge_auth_audit_log var');
select is(has_function_privilege('anon', 'public.purge_auth_audit_log(uuid, text)', 'execute'), false,
  'anon denetim kaydı temizleyemez');
select is(has_function_privilege('authenticated', 'public.purge_auth_audit_log(uuid, text)', 'execute'), false,
  'giriş yapmış kullanıcı (koç dahil) denetim kaydı temizleyemez');
select is(has_function_privilege('service_role', 'public.purge_auth_audit_log(uuid, text)', 'execute'), true,
  'secret key denetim kaydı temizleyebilir');
select is(has_function_privilege('authenticated', 'public.auth_audit_log_count(uuid, text)', 'execute'), false,
  'giriş yapmış kullanıcı denetim kaydı sayamaz');
select is(has_function_privilege('anon', 'public.auth_audit_log_count(uuid, text)', 'execute'), false,
  'anon denetim kaydı sayamaz');

-- ===========================================================================
-- Öğrenci A'yı "dolu" hâle getir: öğrencinin yapabileceği her şey
-- ===========================================================================
-- Fotoğraf zorunlu, fotoğraflı ve tamamlanmış görev (YK005 devrede)
update public.tasks set photo_required = true where id = tests.id('gorevA_bugun');

select tests.giris('ogrenciA');
select lives_ok(format('select public.set_task_status(%L, %L)', tests.id('gorevA_bugun'), 'tamamlandi'),
  'A fotoğraf zorunlu görevi tamamladı');
select lives_ok(format('select public.set_task_status(%L, %L, %L)', tests.id('gorevA_2gun'), 'yapilamadi', 'Hastaydım'),
  'A bir görevi yapılamadı işaretledi (neden yazıldı)');
select lives_ok(
  format('insert into public.comments (task_id, body) values (%L, %L)', tests.id('gorevA_bugun'), 'Hocam bitirdim'),
  'A yorum yazdı');
select lives_ok(
  'insert into public.consents (version, explicit_consent, is_minor, parent_consent) values (''2026-11-17'', true, true, true)',
  'A KVKK onayı verdi');

-- Koç "Tekrar et" der ve görevi gelecek haftaya (taslak) kopyalar → repeated_from bağı
select tests.giris('koc1');
select lives_ok(format('select public.review_task(%L, %L, %L, %L, %L)', tests.id('gorevA_bugun'), 'tekrar_et',
    (select student_activity_at from public.tasks where id = tests.id('gorevA_bugun')),
    tests.bugun() + 4, 'Bir daha çöz'),
  'koç tekrar et dedi, kopya ve yorum oluştu');
select tests.cikis();

-- Silmeyi engelleyebilecek kurallar gerçekten devrede mi?
select is((select count(*) from public.tasks where repeated_from = tests.id('gorevA_bugun')), 1::bigint,
  'tekrar kopyası var (repeated_from)');
select throws_ok(format('delete from public.submission_photos where id = %L', tests.id('fotoA')),
  'YK005', null, 'YK005: tek başına son fotoğraf silinemez');
select tests.giris('koc1');
select throws_ok(format('update public.weeks set status = %L where id = %L', 'draft', tests.id('haftaA')),
  '23514', null, 'guard_week_unpublish: öğrencinin işlem yaptığı hafta taslağa alınamaz');
select tests.cikis();
select is((select count(*) from public.comments c join public.tasks t on t.id = c.task_id
           where t.student_id = tests.id('ogrenciA') and c.author_id = tests.id('ogrenciA')), 1::bigint,
  'A''nın kendi yazdığı yorum var (author_id bağı)');
select is((select count(*) from public.comments c join public.tasks t on t.id = c.task_id
           where t.student_id = tests.id('ogrenciA') and c.author_id = tests.id('koc1')), 2::bigint,
  'koçun A''nın görevlerine yazdığı yorumlar var');

-- Auth denetim kayıtları (Supabase Auth'un yazdığı biçimde): A, B ve koç için
insert into auth.audit_log_entries (instance_id, id, payload, created_at) values
  ('00000000-0000-0000-0000-000000000000', gen_random_uuid(),
   json_build_object('action', 'login', 'actor_id', tests.id('ogrenciA'), 'actor_username', 'a@test.local',
     'actor_name', 'Öğrenci A'), now()),
  ('00000000-0000-0000-0000-000000000000', gen_random_uuid(),
   json_build_object('action', 'user_signedup', 'actor_username', 'service_role',
     'traits', json_build_object('user_email', 'a@test.local', 'user_id', tests.id('ogrenciA'))), now()),
  ('00000000-0000-0000-0000-000000000000', gen_random_uuid(),
   json_build_object('action', 'user_recovery_requested', 'actor_username', 'A@Test.Local'), now()),
  ('00000000-0000-0000-0000-000000000000', gen_random_uuid(),
   json_build_object('action', 'login', 'actor_id', tests.id('ogrenciB'), 'actor_username', 'b@test.local'), now()),
  ('00000000-0000-0000-0000-000000000000', gen_random_uuid(),
   json_build_object('action', 'login', 'actor_id', tests.id('koc1'), 'actor_username', 'koc1@test.local'), now());

-- ===========================================================================
-- Diğer öğrencilerin silme öncesi hâli
-- ===========================================================================
create temp table onceki as
select s.id as ogrenci,
  (select count(*) from public.weeks w where w.student_id = s.id) as hafta,
  (select count(*) from public.week_coach_notes n join public.weeks w on w.id = n.week_id where w.student_id = s.id) as notlar,
  (select count(*) from public.tasks t where t.student_id = s.id) as gorev,
  (select count(*) from public.submissions x join public.tasks t on t.id = x.task_id where t.student_id = s.id) as teslim,
  (select count(*) from public.submission_photos f join public.submissions x on x.id = f.submission_id
     join public.tasks t on t.id = x.task_id where t.student_id = s.id) as foto,
  (select count(*) from public.comments c join public.tasks t on t.id = c.task_id where t.student_id = s.id) as yorum,
  (select count(*) from public.consents k where k.user_id = s.id) as onay,
  (select count(*) from storage.objects o where o.bucket_id = 'submission-photos' and o.name like s.id || '/%') as dosya,
  (select row(p.full_name, p.coach_id, p.archived, p.updated_at)::text from public.profiles p where p.id = s.id) as profil
from public.profiles s
where s.id in (tests.id('ogrenciB'), tests.id('ogrenciC'), tests.id('koc1'), tests.id('koc2'));

-- ===========================================================================
-- Hesap varken denetim kaydı temizlenemez
-- ===========================================================================
select throws_ok(format('select public.purge_auth_audit_log(%L, %L)', tests.id('ogrenciA'), 'a@test.local'),
  '55000', null, 'hesap hâlâ varken denetim kaydı temizlenmez');

-- ===========================================================================
-- Sil: auth kullanıcısı (sunucuda auth.admin.deleteUser bunu yapar)
-- ===========================================================================
select lives_ok(format('delete from auth.users where id = %L', tests.id('ogrenciA')),
  'öğrenci A''nın hesabı silindi (trigger''lar cascade''i engellemedi)');

select is((select count(*) from public.profiles where id = tests.id('ogrenciA')), 0::bigint, 'profil kalmadı');
select is((select count(*) from public.weeks where student_id = tests.id('ogrenciA')), 0::bigint, 'hafta kalmadı');
select is((select count(*) from public.week_coach_notes where id = tests.id('notA')), 0::bigint, 'koçun özel notu kalmadı');
select is((select count(*) from public.tasks where student_id = tests.id('ogrenciA')), 0::bigint,
  'görev kalmadı (tekrar kopyası dahil)');
select is((select count(*) from public.submissions where id = tests.id('teslimA')
           or task_id in (tests.id('gorevA_bugun'), tests.id('gorevA_2gun'))), 0::bigint, 'teslim kalmadı');
select is((select count(*) from public.submission_photos where storage_path like tests.id('ogrenciA') || '/%'),
  0::bigint, 'fotoğraf kaydı kalmadı');
select is((select count(*) from public.comments where author_id = tests.id('ogrenciA')
           or task_id in (tests.id('gorevA_bugun'), tests.id('gorevA_2gun'))), 0::bigint,
  'yorum kalmadı (öğrencinin ve koçun yazdıkları)');
select is((select count(*) from public.consents where user_id = tests.id('ogrenciA')), 0::bigint, 'KVKK onayı kalmadı');

-- Depo dosyaları veritabanından silinemez (Storage API siler); kalırsa yetim dosya olarak bulunur
select ok(tests.id('ogrenciA') || '/' || tests.id('teslimA') || '/foto1.jpg'
          in (select public.orphan_photo_objects(interval '-1 hour')), -- test tek transaction: now() sabit
  'depoda kalan dosya yetim dosya listesinde görünür (güvenlik ağı)');

-- Denetim kayıtları: yalnızca A'nınkiler silinir (e-posta büyük/küçük harf duyarsız)
select is(public.auth_audit_log_count(tests.id('ogrenciA'), 'a@test.local'), 3, 'A''nın 3 denetim kaydı sayıldı');
select is(public.purge_auth_audit_log(tests.id('ogrenciA'), 'a@test.local'), 3, 'A''nın 3 denetim kaydı silindi');
select is(public.auth_audit_log_count(tests.id('ogrenciA'), 'a@test.local'), 0, 'sayım da 0 diyor');
select is((select count(*) from auth.audit_log_entries where payload::text ilike '%a@test.local%'
           or payload::text like '%' || tests.id('ogrenciA') || '%'), 0::bigint, 'A''ya ait denetim kaydı kalmadı');
select is((select count(*) from auth.audit_log_entries where payload ->> 'actor_id' in
           (tests.id('ogrenciB')::text, tests.id('koc1')::text)), 2::bigint, 'B''nin ve koçun denetim kayıtları duruyor');

-- ===========================================================================
-- Diğer öğrencilere ve koçlara hiçbir şey olmadı
-- ===========================================================================
select results_eq(
  $$ select s.id,
       (select count(*) from public.weeks w where w.student_id = s.id),
       (select count(*) from public.week_coach_notes n join public.weeks w on w.id = n.week_id where w.student_id = s.id),
       (select count(*) from public.tasks t where t.student_id = s.id),
       (select count(*) from public.submissions x join public.tasks t on t.id = x.task_id where t.student_id = s.id),
       (select count(*) from public.submission_photos f join public.submissions x on x.id = f.submission_id
          join public.tasks t on t.id = x.task_id where t.student_id = s.id),
       (select count(*) from public.comments c join public.tasks t on t.id = c.task_id where t.student_id = s.id),
       (select count(*) from public.consents k where k.user_id = s.id),
       (select count(*) from storage.objects o where o.bucket_id = 'submission-photos' and o.name like s.id || '/%'),
       (select row(p.full_name, p.coach_id, p.archived, p.updated_at)::text from public.profiles p where p.id = s.id)
     from public.profiles s
     where s.id in (tests.id('ogrenciB'), tests.id('ogrenciC'), tests.id('koc1'), tests.id('koc2'))
     order by s.id $$,
  $$ select * from onceki order by ogrenci $$,
  'B, C ve iki koçun tüm verileri silmeden önceki gibi');
select is((select count(*) from public.tasks where student_id = tests.id('ogrenciB')), 1::bigint,
  'B''nin görevi duruyor (aynı koç)');

-- ===========================================================================
-- Silme kaydı: yalnızca koç, yalnızca kendi adına; yalnızca kendi kayıtlarını görür
-- ===========================================================================
select tests.giris('koc1');
select lives_ok('insert into public.student_deletions (had_consent, photo_count) values (true, 1)',
  'koç kendi adına silme kaydı ekler');
select throws_ok(format('insert into public.student_deletions (coach_id, had_consent, photo_count) values (%L, false, 0)',
    tests.id('koc2')),
  '42501', null, 'koç başka koç adına silme kaydı ekleyemez');
select is((select count(*) from public.student_deletions), 1::bigint, 'koç kendi silme kaydını görür');
select is((select coach_id from public.student_deletions), tests.id('koc1'), 'kayıt koçun kimliğiyle yazıldı');
select tests.giris('koc2');
select is((select count(*) from public.student_deletions), 0::bigint, 'başka koç bu kaydı göremez');
select tests.giris('ogrenciB');
select is((select count(*) from public.student_deletions), 0::bigint, 'öğrenci silme kaydını göremez');
select throws_ok('insert into public.student_deletions (had_consent, photo_count) values (false, 0)',
  '42501', null, 'öğrenci silme kaydı ekleyemez');
select tests.cikis();

-- ===========================================================================
-- Daveti bekleyen (hiç giriş yapmamış, onayı olmayan) öğrenci de silinir
-- ===========================================================================
insert into auth.users (id, instance_id, aud, role, email, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
values ('eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee', '00000000-0000-0000-0000-000000000000', 'authenticated',
  'authenticated', 'davetli@test.local', json_build_object('role', 'student', 'coach_id', tests.id('koc1'))::jsonb,
  '{"full_name":"Davetli"}', now(), now());
select is((select count(*) from public.profiles where id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'), 1::bigint,
  'davetli öğrencinin profili açıldı');
select lives_ok($$ delete from auth.users where id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee' $$,
  'daveti bekleyen öğrenci silindi');
select is((select count(*) from public.profiles where id = 'eeeeeeee-eeee-eeee-eeee-eeeeeeeeeeee'), 0::bigint,
  'davetli öğrencinin profili kalmadı');

-- ===========================================================================
-- Koç, öğrencisi varken silinemez (koç hesabının silinmesi bu adımın konusu değil)
-- ===========================================================================
select throws_ok(format('delete from auth.users where id = %L', tests.id('koc1')),
  '23503', null, 'öğrencisi olan koç silinemez (coach_id bağı)');

select * from finish();
rollback;
