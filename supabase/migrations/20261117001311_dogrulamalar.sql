-- Trigger'larla uygulanan kurallar.
--   23514: veri doğrulama (her rol için geçerli, postgres/service_role dahil)
--   42501: yetki (yalnızca API rolleri authenticated/anon için; RLS'yi atlayan roller bunları da atlar)
--
-- Yetki trigger'ları security invoker'dır: current_user, isteği yapan rolü gösterir.
-- (security definer olsaydı current_user her zaman fonksiyon sahibi olurdu.)

-- ---------------------------------------------------------------------------
-- 23514: görev, bağlı olduğu haftanın öğrencisine ait ve haftanın 7 günü içinde olmalı
-- ---------------------------------------------------------------------------
create function private.check_task_week()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  w public.weeks%rowtype;
begin
  select * into w from public.weeks where id = new.week_id;
  if not found then
    return new; -- yabancı anahtar kısıtı hata verecek
  end if;

  if new.student_id is distinct from w.student_id then
    raise exception 'Görevin öğrencisi haftanın öğrencisiyle aynı olmalı'
      using errcode = '23514';
  end if;

  if new.date < w.start_date or new.date > w.start_date + 6 then
    raise exception 'Görev tarihi % haftanın (% – %) dışında', new.date, w.start_date, w.start_date + 6
      using errcode = '23514';
  end if;

  return new;
end
$$;

create trigger check_task_week
  before insert or update of week_id, student_id, date on public.tasks
  for each row execute function private.check_task_week();

-- ---------------------------------------------------------------------------
-- 23514: haftanın başlangıcı veya öğrencisi değişirse mevcut görevler yine uyumlu kalmalı
-- ---------------------------------------------------------------------------
create function private.check_week_tasks()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
    select 1 from public.tasks t
    where t.week_id = new.id
      and (
        t.student_id is distinct from new.student_id
        or t.date < new.start_date
        or t.date > new.start_date + 6
      )
  ) then
    raise exception 'Haftadaki görevler yeni öğrenci veya tarih aralığıyla uyumsuz'
      using errcode = '23514';
  end if;

  return new;
end
$$;

create trigger check_week_tasks
  before update of start_date, student_id on public.weeks
  for each row execute function private.check_week_tasks();

-- ---------------------------------------------------------------------------
-- 23514: bir teslimde en fazla 10 fotoğraf
-- Teslim satırı kilitlenir; eşzamanlı yüklemeler sınırı aşamaz.
-- ---------------------------------------------------------------------------
create function private.check_photo_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  perform 1 from public.submissions where id = new.submission_id for update;

  if (
    select count(*) from public.submission_photos
    where submission_id = new.submission_id
      and id is distinct from new.id
  ) >= 10 then
    raise exception 'Bir teslime en fazla 10 fotoğraf eklenebilir'
      using errcode = '23514';
  end if;

  return new;
end
$$;

create trigger check_photo_limit
  before insert or update of submission_id on public.submission_photos
  for each row execute function private.check_photo_limit();

-- ---------------------------------------------------------------------------
-- 42501: profiles — id, role ve coach_id istemciden değiştirilemez; archived'ı yalnızca koç değiştirir
-- ---------------------------------------------------------------------------
create function private.guard_profile_update()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if new.id is distinct from old.id
     or new.role is distinct from old.role
     or new.coach_id is distinct from old.coach_id then
    raise exception 'Rol ve koç bilgisi değiştirilemez'
      using errcode = '42501';
  end if;

  if new.archived is distinct from old.archived and not private.is_coach_of(old.id) then
    raise exception 'Arşiv durumunu yalnızca koç değiştirebilir'
      using errcode = '42501';
  end if;

  return new;
end
$$;

create trigger guard_profile_update
  before update on public.profiles
  for each row execute function private.guard_profile_update();

-- ---------------------------------------------------------------------------
-- 42501: tasks — öğrenci yalnızca status'u değiştirir; tarihi bugün − 2'den eski görev kilitlidir
-- Koç her alanı değiştirebilir. Karşılaştırma tüm sütunlar üzerinden yapılır,
-- böylece ileride eklenecek sütunlar da otomatik olarak korunur.
-- ---------------------------------------------------------------------------
create function private.guard_task_update()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if current_user not in ('authenticated', 'anon') then
    return new;
  end if;

  if private.is_coach_of(old.student_id) then
    return new;
  end if;

  if (to_jsonb(new) - 'status' - 'updated_at') is distinct from (to_jsonb(old) - 'status' - 'updated_at') then
    raise exception 'Öğrenci görevde yalnızca durumu değiştirebilir'
      using errcode = '42501';
  end if;

  if old.date < public.today_tr() - 2 then
    raise exception 'Bu görev kilitlendi (2 günden eski)'
      using errcode = '42501';
  end if;

  return new;
end
$$;

create trigger guard_task_update
  before update on public.tasks
  for each row execute function private.guard_task_update();

revoke all on function
  private.check_task_week(),
  private.check_week_tasks(),
  private.check_photo_limit(),
  private.guard_profile_update(),
  private.guard_task_update()
from public, anon, authenticated;
