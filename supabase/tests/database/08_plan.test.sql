-- 4. adım: "Geçen haftayı kopyala" fonksiyonu ve yayındaki haftayı taslağa alma kuralı
begin;
\ir ../fixtures/veri.psql
select no_plan();

-- ===========================================================================
-- copy_previous_week
-- ===========================================================================

-- Şema
select has_function('public', 'copy_previous_week', array['uuid', 'date', 'boolean'], 'copy_previous_week fonksiyonu var');
select is(
  (select prosecdef from pg_proc where oid = 'public.copy_previous_week(uuid, date, boolean)'::regprocedure),
  false, 'copy_previous_week security invoker (RLS''ye tabi)');
select is(
  has_function_privilege('anon', 'public.copy_previous_week(uuid, date, boolean)', 'execute'),
  false, 'anon copy_previous_week çalıştıramaz');

-- Kaynak haftadaki görevlere durum ve inceleme sonucu verelim (kopyada sıfırlanmalı)
update public.tasks set status = 'tamamlandi', review_status = 'onaylandi' where id = tests.id('gorevA_bugun');
update public.tasks set status = 'yapilamadi', review_status = 'tekrar_et', photo_required = true,
  topic = 'Paragrafta ana düşünce', resource = 'X Yayınları', target_minutes = 45, sort_order = 3
  where id = tests.id('gorevA_2gun');

-- Yetki
select tests.giris('ogrenciA');
select throws_ok(format('select public.copy_previous_week(%L, %L)', tests.id('ogrenciA'), tests.bugun() + 11),
  '42501', null, 'öğrenci kendi haftasını kopyalayamaz');
select tests.giris('koc2');
select throws_ok(format('select public.copy_previous_week(%L, %L)', tests.id('ogrenciA'), tests.bugun() + 11),
  '42501', null, 'koç 2, koç 1''in öğrencisinin haftasını kopyalayamaz');
select tests.giris('veli');
select throws_ok(format('select public.copy_previous_week(%L, %L)', tests.id('ogrenciA'), tests.bugun() + 11),
  '42501', null, 'veli hafta kopyalayamaz');
select tests.anonim();
select throws_ok(format('select public.copy_previous_week(%L, %L)', tests.id('ogrenciA'), tests.bugun() + 11),
  '42501', null, 'ziyaretçi hafta kopyalayamaz');
select tests.cikis();
select is((select count(*) from public.weeks where student_id = tests.id('ogrenciA') and start_date = tests.bugun() + 11),
  0::bigint, 'yetkisiz denemeler hafta açmadı');

-- Geçen hafta yoksa: hata ve hiçbir şey oluşmaz (atomik)
select tests.giris('koc1');
select throws_ok($$select public.copy_previous_week('$$ || tests.id('ogrenciA') || $$', '2030-01-07')$$,
  'YK001', null, 'geçen hafta yoksa YK001');
select tests.cikis();
select is((select count(*) from public.weeks where student_id = tests.id('ogrenciA') and start_date = '2030-01-07'),
  0::bigint, 'hata olunca hedef hafta da açılmış olmaz (atomik)');

-- Geçen hafta var ama boşsa: hata
insert into public.weeks (student_id, start_date) values (tests.id('ogrenciB'), '2030-01-07');
select tests.giris('koc1');
select throws_ok($$select public.copy_previous_week('$$ || tests.id('ogrenciB') || $$', '2030-01-14')$$,
  'YK001', null, 'geçen hafta boşsa YK001');

-- Yeni haftaya kopyalama: haftaA2 (bugün+4, taslak, 1 görev) → bugün+11
select tests.giris('koc1');
select is(public.copy_previous_week(tests.id('ogrenciA'), tests.bugun() + 11), 1,
  'boş yeni haftaya kopyalama, kopyalanan görev sayısını döndürür');
select tests.cikis();
select is((select status::text from public.weeks where student_id = tests.id('ogrenciA') and start_date = tests.bugun() + 11),
  'draft', 'hedef hafta yoksa taslak olarak açılır');
select is((select goals from public.weeks where student_id = tests.id('ogrenciA') and start_date = tests.bugun() + 11),
  null, 'haftalık hedefler kopyalanmaz');
select is((select count(*) from public.week_coach_notes n join public.weeks w on w.id = n.week_id
           where w.student_id = tests.id('ogrenciA') and w.start_date = tests.bugun() + 11),
  0::bigint, 'koçun özel notu kopyalanmaz');
select is((select t.date from public.tasks t join public.weeks w on w.id = t.week_id
           where w.student_id = tests.id('ogrenciA') and w.start_date = tests.bugun() + 11),
  tests.bugun() + 11, 'görev tarihi 7 gün ileri kaydırılır');

-- Aynı haftaya ikinci kez (ekleme seçeneği olmadan): hata, görev çoğalmaz
select tests.giris('koc1');
select throws_ok(format('select public.copy_previous_week(%L, %L)', tests.id('ogrenciA'), tests.bugun() + 11),
  'YK002', null, 'görevi olan haftaya ekleme seçeneği olmadan kopyalanamaz');
select tests.cikis();
select is((select count(*) from public.tasks t join public.weeks w on w.id = t.week_id
           where w.student_id = tests.id('ogrenciA') and w.start_date = tests.bugun() + 11),
  1::bigint, 'ikinci deneme görevleri çoğaltmadı');

-- Dolu haftaya ekleme: haftaA (bugün−3, 3 görev) → haftaA2 (bugün+4, 1 görev)
select tests.giris('koc1');
select throws_ok(format('select public.copy_previous_week(%L, %L)', tests.id('ogrenciA'), tests.bugun() + 4),
  'YK002', null, 'haftaA2 dolu: ekleme seçeneği olmadan YK002');
select is(public.copy_previous_week(tests.id('ogrenciA'), tests.bugun() + 4, true), 3,
  'ekleme seçeneğiyle 3 görev eklenir');
select tests.cikis();

select is((select count(*) from public.tasks where week_id = tests.id('haftaA2')), 4::bigint,
  'haftaA2''de mevcut görev korunur, toplam 4 görev olur');
select is((select count(*) from public.tasks where week_id = tests.id('haftaA')), 3::bigint,
  'geçen haftanın görevleri yerinde kalır');
select is((select status::text from public.tasks where id = tests.id('gorevA_bugun')), 'tamamlandi',
  'geçen haftanın görev durumu değişmez');

select set_eq(
  $$select date, subject, description from public.tasks where week_id = '$$ || tests.id('haftaA2') || $$' and id <> '$$ || tests.id('gorevA_taslak') || $$'$$,
  $$select date + 7, subject, description from public.tasks where week_id = '$$ || tests.id('haftaA') || $$'$$,
  'kopyalar aynı ders ve açıklamayla, tam 7 gün sonraki tarihlerde');
select is(
  (select count(*) from public.tasks where week_id = tests.id('haftaA2')
     and id <> tests.id('gorevA_taslak') and (status <> 'bekliyor' or review_status is not null)),
  0::bigint, 'kopyalarda durum "bekliyor", inceleme sonucu boş');
select is(
  (select row(topic, resource, target_minutes, photo_required, type::text, exam::text)::text from public.tasks
     where week_id = tests.id('haftaA2') and date = tests.bugun() + 5),
  row('Paragrafta ana düşünce', 'X Yayınları', 45, true, 'paragraf_okuma', 'TYT')::text,
  'konu, kaynak, hedef, fotoğraf zorunluluğu, tür ve sınav kopyalanır');
select is(
  (select sort_order from public.tasks where week_id = tests.id('haftaA2') and date = tests.bugun() + 4
     and id <> tests.id('gorevA_taslak')),
  (select sort_order + 1 from public.tasks where id = tests.id('gorevA_taslak')),
  'eklenen görev, o günün mevcut görevlerinden sonra sıralanır');
select is((select count(*) from public.submissions s join public.tasks t on t.id = s.task_id where t.week_id = tests.id('haftaA2')),
  0::bigint, 'teslimler kopyalanmaz');

-- ===========================================================================
-- Taslağa alma kuralı
-- ===========================================================================
select has_trigger('public', 'weeks', 'guard_week_unpublish', 'weeks: taslağa alma trigger''ı var');

-- haftaA: yayında, teslimi ve tamamlanmış görevi var
select tests.giris('koc1');
select throws_ok($$update public.weeks set status = 'draft' where id = '$$ || tests.id('haftaA') || $$'$$,
  '23514', null, 'öğrencinin işlem yaptığı hafta taslağa alınamaz');

-- Temiz bir yayındaki hafta: ogrenciB, 2031-01-06, tek görev
select tests.cikis();
insert into public.weeks (id, student_id, start_date, status)
  values ('e0000000-0000-0000-0000-000000000001', tests.id('ogrenciB'), '2031-01-06', 'published');
insert into public.tasks (id, week_id, student_id, date, subject, description)
  values ('e1000000-0000-0000-0000-000000000001', 'e0000000-0000-0000-0000-000000000001', tests.id('ogrenciB'),
          '2031-01-07', 'Matematik', 'Problemler');

select tests.giris('koc1');
select lives_ok($$update public.weeks set status = 'draft' where id = 'e0000000-0000-0000-0000-000000000001'$$,
  'öğrencinin hiç işlem yapmadığı hafta taslağa alınabilir');
select lives_ok($$update public.weeks set status = 'published' where id = 'e0000000-0000-0000-0000-000000000001'$$,
  'taslak hafta yeniden yayınlanabilir');

-- Yalnızca koçun yorumu: engel değil
select tests.cikis();
insert into public.comments (task_id, author_id, body)
  values ('e1000000-0000-0000-0000-000000000001', tests.id('koc1'), 'Kolay gelsin');
select tests.giris('koc1');
select lives_ok($$update public.weeks set status = 'draft' where id = 'e0000000-0000-0000-0000-000000000001'$$,
  'yalnızca koçun yorumu varsa taslağa alınabilir');
select tests.cikis();
update public.weeks set status = 'published' where id = 'e0000000-0000-0000-0000-000000000001';

-- 1) Durumu "bekliyor" dışında olan görev
update public.tasks set status = 'kismen' where id = 'e1000000-0000-0000-0000-000000000001';
select tests.giris('koc1');
select throws_ok($$update public.weeks set status = 'draft' where id = 'e0000000-0000-0000-0000-000000000001'$$,
  '23514', null, 'durumu işaretlenmiş görev varsa taslağa alınamaz');
select tests.cikis();
update public.tasks set status = 'bekliyor' where id = 'e1000000-0000-0000-0000-000000000001';

-- 2) Teslim (görev durumu "bekliyor" olsa bile)
insert into public.submissions (id, task_id, minutes)
  values ('e2000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000001', 30);
select tests.giris('koc1');
select throws_ok($$update public.weeks set status = 'draft' where id = 'e0000000-0000-0000-0000-000000000001'$$,
  '23514', null, 'teslim varsa taslağa alınamaz');
select tests.cikis();
delete from public.submissions where id = 'e2000000-0000-0000-0000-000000000001';

-- 3) Öğrencinin yorumu
insert into public.comments (id, task_id, author_id, body)
  values ('e4000000-0000-0000-0000-000000000001', 'e1000000-0000-0000-0000-000000000001', tests.id('ogrenciB'), 'Hocam soru');
select tests.giris('koc1');
select throws_ok($$update public.weeks set status = 'draft' where id = 'e0000000-0000-0000-0000-000000000001'$$,
  '23514', null, 'öğrencinin yorumu varsa taslağa alınamaz');
select tests.cikis();
select is((select status::text from public.weeks where id = 'e0000000-0000-0000-0000-000000000001'), 'published',
  'engellenen denemeler haftayı yayında bıraktı');

-- Kural yönetici için de geçerli (veri kuralı)
select throws_ok($$update public.weeks set status = 'draft' where id = 'e0000000-0000-0000-0000-000000000001'$$,
  '23514', null, 'kural RLS''yi atlayan roller için de geçerli');

-- Başka alanların güncellenmesi engellenmez
select tests.giris('koc1');
select lives_ok($$update public.weeks set goals = 'Yeni hedef' where id = '$$ || tests.id('haftaA') || $$'$$,
  'işlem yapılmış yayındaki haftanın hedefleri güncellenebilir');

select * from finish();
rollback;
