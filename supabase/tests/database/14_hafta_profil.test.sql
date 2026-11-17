-- 7. adım: haftalar çakışamaz, hafta başlangıç günü değişikliği (YK011), son görülme (touch_last_seen)
begin;
\ir ../fixtures/veri.psql
select no_plan();

-- ===========================================================================
-- Haftalar çakışamaz (haftaA: bugün-3 … bugün+3, haftaA2: bugün+4 … bugün+10)
-- ===========================================================================
select tests.giris('koc1');
select throws_ok(format('insert into public.weeks (student_id, start_date) values (%L, %L)', tests.id('ogrenciA'), tests.bugun()),
  '23P01', null, 'aynı öğrencinin haftaları çakışamaz (kısmen örtüşen hafta)');
select throws_ok(format('insert into public.weeks (student_id, start_date) values (%L, %L)', tests.id('ogrenciA'), tests.bugun() + 10),
  '23P01', null, 'tek günü örtüşen hafta da açılamaz');
select lives_ok(format('insert into public.weeks (student_id, start_date) values (%L, %L)', tests.id('ogrenciA'), tests.bugun() + 11),
  'bitişik hafta açılabilir');
select lives_ok(format('insert into public.weeks (student_id, start_date) values (%L, %L)', tests.id('ogrenciB'), tests.bugun() + 4),
  'başka öğrencinin haftası çakışma sayılmaz (haftaA2 ile aynı tarih)');
select throws_ok(format('update public.weeks set start_date = %L where id = %L', tests.bugun() + 2, tests.id('haftaA')),
  null, null, 'mevcut hafta başka haftanın üstüne kaydırılamaz');

-- ===========================================================================
-- Hafta başlangıç günü
-- ===========================================================================
-- Kayıtlı haftası süren öğrencide değiştirilemez (YK011)
select tests.giris('koc1');
select throws_ok(format('update public.profiles set week_start_day = %s where id = %L',
    (select case when week_start_day = 7 then 1 else week_start_day + 1 end from public.profiles where id = tests.id('ogrenciA')),
    tests.id('ogrenciA')),
  'YK011', null, 'bu hafta veya sonrası için haftası olan öğrencide başlangıç günü değişmez');
select lives_ok(format('update public.profiles set week_start_day = week_start_day where id = %L', tests.id('ogrenciA')),
  'aynı değeri yazmak (değişiklik yok) serbest');

-- Haftası olmayan öğrencide değişir
select tests.cikis();
delete from public.weeks where student_id = tests.id('ogrenciB');
select tests.giris('koc1');
select lives_ok(format('update public.profiles set week_start_day = 3 where id = %L', tests.id('ogrenciB')),
  'haftası olmayan öğrencide başlangıç günü değişir');
select tests.cikis();
select is((select week_start_day from public.profiles where id = tests.id('ogrenciB')), 3::smallint, 'yeni başlangıç günü kaydedildi');

-- Son haftası 2 hafta önce bitmişse (ara vermiş öğrenci) değişir
insert into public.weeks (student_id, start_date) values (tests.id('ogrenciB'), tests.bugun() - 20);
select tests.giris('koc1');
select lives_ok(format('update public.profiles set week_start_day = 5 where id = %L', tests.id('ogrenciB')),
  'son haftası geçmişte bitmiş öğrencide başlangıç günü değişir');
select tests.cikis();
select is((select start_date from public.weeks where student_id = tests.id('ogrenciB')), tests.bugun() - 20,
  'eski hafta olduğu gibi kaldı');

-- Haftası bugünü kapsıyorsa değişmez
insert into public.weeks (student_id, start_date) values (tests.id('ogrenciB'), tests.bugun() - 3);
select tests.giris('koc1');
select throws_ok(format('update public.profiles set week_start_day = 3 where id = %L', tests.id('ogrenciB')),
  'YK011', null, 'bugünü kapsayan haftası varken başlangıç günü değişmez');
select tests.cikis();
select is((select week_start_day from public.profiles where id = tests.id('ogrenciB')), 5::smallint, 'başlangıç günü değişmedi');

-- Öğrenci kendi başlangıç gününü ve arşiv durumunu değiştiremez
select tests.cikis();
delete from public.weeks where student_id = tests.id('ogrenciB');
select tests.giris('ogrenciB');
select throws_ok('update public.profiles set week_start_day = 1 where id = auth.uid()', '42501', null,
  'öğrenci hafta başlangıç gününü değiştiremez');

-- Başka koç değiştiremez (satırı göremez → 0 satır)
select tests.giris('koc2');
update public.profiles set week_start_day = 1 where id = tests.id('ogrenciB');
select tests.cikis();
select is((select week_start_day from public.profiles where id = tests.id('ogrenciB')), 5::smallint, 'başka koç değiştiremedi');

-- week_start_for, hafta.ts haftaBasi ile aynı: 2026-11-18 (Çarşamba) için
select is(private.week_start_for('2026-11-18', 1), '2026-11-16'::date, 'Pazartesi başlangıçlı hafta');
select is(private.week_start_for('2026-11-18', 3), '2026-11-18'::date, 'Çarşamba başlangıçlı hafta: aynı gün');
select is(private.week_start_for('2026-11-18', 4), '2026-11-12'::date, 'Perşembe başlangıçlı hafta: önceki Perşembe');
select is(private.week_start_for('2026-11-22', 7), '2026-11-22'::date, 'Pazar başlangıçlı hafta');

-- ===========================================================================
-- Son görülme
-- ===========================================================================
select has_function('public', 'touch_last_seen', array[]::text[], 'touch_last_seen fonksiyonu var');
select is(has_function_privilege('anon', 'public.touch_last_seen()', 'execute'), false, 'anon çalıştıramaz');

select tests.giris('ogrenciA');
select throws_ok('update public.profiles set last_seen_at = now() where id = auth.uid()', '42501', null,
  'son görülme doğrudan yazılamaz');
select lives_ok('select public.touch_last_seen()', 'öğrenci son görülmesini yazar');
select tests.cikis();
select isnt((select last_seen_at from public.profiles where id = tests.id('ogrenciA')), null, 'son görülme yazıldı');

-- 5 dakikadan sık yazılmaz
update public.profiles set last_seen_at = now() - interval '1 minute' where id = tests.id('ogrenciA');
select tests.giris('ogrenciA');
select lives_ok('select public.touch_last_seen()', 'yeniden çağrılır');
select tests.cikis();
select ok((select last_seen_at < now() - interval '30 seconds' from public.profiles where id = tests.id('ogrenciA')),
  '5 dakika dolmadan güncellenmez');

-- Koç, öğrencinin son görülmesini okur ama yazamaz
select tests.giris('koc1');
select isnt((select last_seen_at from public.profiles where id = tests.id('ogrenciA')), null, 'koç son görülmeyi görür');
select throws_ok(format('update public.profiles set last_seen_at = null where id = %L', tests.id('ogrenciA')), '42501', null,
  'koç son görülmeyi değiştiremez');

select * from finish();
rollback;
