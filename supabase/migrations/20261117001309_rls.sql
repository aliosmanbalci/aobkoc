-- Satır düzeyi güvenlik (RLS): yetki yardımcıları, politikalar ve rol yetkileri.
--
-- "Koç": öğrencinin profiles.coach_id değerindeki ve role = 'coach' olan kullanıcı.
-- Yardımcılar security definer çalışır (profiles üzerinde RLS özyinelemesini önlemek için)
-- ve API'ye açık olmayan private şemasındadır.
-- Yetkisiz SELECT/UPDATE/DELETE sessizce 0 satır etkiler; yetkisiz INSERT 42501 hatası verir.

-- ---------------------------------------------------------------------------
-- Şema ve fonksiyon yetkileri
-- ---------------------------------------------------------------------------
revoke all on schema private from public;
grant usage on schema private to authenticated;
alter default privileges in schema private revoke execute on functions from public;

-- ---------------------------------------------------------------------------
-- Yetki yardımcıları
-- ---------------------------------------------------------------------------

-- Giriş yapan kullanıcı, verilen öğrencinin koçu mu?
create function private.is_coach_of(p_student uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles s
    join public.profiles c on c.id = s.coach_id
    where s.id = p_student
      and c.id = (select auth.uid())
      and c.role = 'coach'
  )
$$;

-- Storage klasör adları metindir; uuid olmayan bir ad sorguyu hataya düşürmesin diye önce biçim kontrol edilir.
create function private.is_coach_of_text(p_student text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when p_student ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
      then private.is_coach_of(p_student::uuid)
    else false
  end
$$;

-- Giriş yapan kullanıcının profilindeki coach_id.
create function private.my_coach_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select coach_id from public.profiles where id = (select auth.uid())
$$;

create function private.is_week_published(p_week uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from public.weeks where id = p_week and status = 'published')
$$;

create function private.is_coach_of_week(p_week uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.weeks w
    where w.id = p_week and private.is_coach_of(w.student_id)
  )
$$;

-- Görevi görebilir mi: görevin öğrencisi (hafta yayınlanmışsa) veya koçu.
create function private.can_view_task(p_task uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.tasks t
    join public.weeks w on w.id = t.week_id
    where t.id = p_task
      and (
        (t.student_id = (select auth.uid()) and w.status = 'published')
        or private.is_coach_of(t.student_id)
      )
  )
$$;

-- Giriş yapan kullanıcı görevin öğrencisi mi ve hafta yayınlanmış mı?
create function private.is_task_student(p_task uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.tasks t
    join public.weeks w on w.id = t.week_id
    where t.id = p_task
      and t.student_id = (select auth.uid())
      and w.status = 'published'
  )
$$;

-- is_task_student + 2 gün kilidi (görev tarihi bugün − 2'den eski olamaz).
-- Yalnızca submissions politikalarında kullanılır; tasks'taki kilit trigger'dadır.
create function private.can_student_edit_task(p_task uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.tasks t
    join public.weeks w on w.id = t.week_id
    where t.id = p_task
      and t.student_id = (select auth.uid())
      and w.status = 'published'
      and t.date >= public.today_tr() - 2
  )
$$;

create function private.can_view_submission(p_submission uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.submissions s
    where s.id = p_submission and private.can_view_task(s.task_id)
  )
$$;

create function private.is_submission_student(p_submission uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.submissions s
    where s.id = p_submission and private.is_task_student(s.task_id)
  )
$$;

revoke all on all functions in schema private from public, anon;
grant execute on function
  private.is_coach_of(uuid),
  private.is_coach_of_text(text),
  private.my_coach_id(),
  private.is_week_published(uuid),
  private.is_coach_of_week(uuid),
  private.can_view_task(uuid),
  private.is_task_student(uuid),
  private.can_student_edit_task(uuid),
  private.can_view_submission(uuid),
  private.is_submission_student(uuid)
to authenticated;

-- ---------------------------------------------------------------------------
-- RLS açık
-- ---------------------------------------------------------------------------
alter table public.profiles          enable row level security;
alter table public.weeks             enable row level security;
alter table public.week_coach_notes  enable row level security;
alter table public.tasks             enable row level security;
alter table public.submissions       enable row level security;
alter table public.submission_photos enable row level security;
alter table public.comments          enable row level security;

-- Giriş yapmamış ziyaretçinin hiçbir tabloya erişimi yok (RLS'ye ek savunma katmanı).
revoke all on all tables in schema public from anon;
alter default privileges for role postgres in schema public revoke all on tables from anon;

-- ---------------------------------------------------------------------------
-- profiles
-- INSERT/DELETE politikası yok: profiller yalnızca auth trigger'ıyla açılır, auth kullanıcısıyla silinir.
-- role/coach_id/archived kısıtları 20261117001311_dogrulamalar.sql içindeki trigger'dadır.
-- ---------------------------------------------------------------------------
create policy "profiles: kendisi, koçun öğrencileri, öğrencinin koçu görür"
  on public.profiles for select to authenticated
  using (
    id = (select auth.uid())
    or private.is_coach_of(id)
    or (role = 'coach' and id = (select private.my_coach_id()))
  );

create policy "profiles: kendisi ve koçu günceller"
  on public.profiles for update to authenticated
  using (id = (select auth.uid()) or private.is_coach_of(id))
  with check (id = (select auth.uid()) or private.is_coach_of(id));

-- ---------------------------------------------------------------------------
-- weeks
-- ---------------------------------------------------------------------------
create policy "weeks: öğrenci yayınlanmış haftalarını, koç tümünü görür"
  on public.weeks for select to authenticated
  using (
    (student_id = (select auth.uid()) and status = 'published')
    or private.is_coach_of(student_id)
  );

create policy "weeks: koç ekler"
  on public.weeks for insert to authenticated
  with check (private.is_coach_of(student_id));

create policy "weeks: koç günceller"
  on public.weeks for update to authenticated
  using (private.is_coach_of(student_id))
  with check (private.is_coach_of(student_id));

create policy "weeks: koç siler"
  on public.weeks for delete to authenticated
  using (private.is_coach_of(student_id));

-- ---------------------------------------------------------------------------
-- week_coach_notes: yalnızca koç. Öğrenci için hiçbir politika yoktur.
-- ---------------------------------------------------------------------------
create policy "week_coach_notes: yalnızca koç"
  on public.week_coach_notes for all to authenticated
  using (private.is_coach_of_week(week_id))
  with check (private.is_coach_of_week(week_id));

-- ---------------------------------------------------------------------------
-- tasks
-- Öğrencinin yalnızca status değiştirmesi ve 2 gün kilidi trigger'dadır (42501 hatası için).
-- ---------------------------------------------------------------------------
create policy "tasks: öğrenci yayınlanmış görevlerini, koç tümünü görür"
  on public.tasks for select to authenticated
  using (
    (student_id = (select auth.uid()) and private.is_week_published(week_id))
    or private.is_coach_of(student_id)
  );

create policy "tasks: koç ekler"
  on public.tasks for insert to authenticated
  with check (private.is_coach_of(student_id));

create policy "tasks: öğrenci (yayınlanmış) ve koç günceller"
  on public.tasks for update to authenticated
  using (
    (student_id = (select auth.uid()) and private.is_week_published(week_id))
    or private.is_coach_of(student_id)
  )
  with check (
    (student_id = (select auth.uid()) and private.is_week_published(week_id))
    or private.is_coach_of(student_id)
  );

create policy "tasks: koç siler"
  on public.tasks for delete to authenticated
  using (private.is_coach_of(student_id));

-- ---------------------------------------------------------------------------
-- submissions: öğrenci yazar, koç yalnızca okur, kimse silmez.
-- UPDATE'te USING kilitsiz, WITH CHECK kilitli: kilitli teslimi güncelleme denemesi 42501 verir.
-- ---------------------------------------------------------------------------
create policy "submissions: görevin öğrencisi ve koçu görür"
  on public.submissions for select to authenticated
  using (private.can_view_task(task_id));

create policy "submissions: öğrenci ekler"
  on public.submissions for insert to authenticated
  with check (private.can_student_edit_task(task_id));

create policy "submissions: öğrenci günceller"
  on public.submissions for update to authenticated
  using (private.is_task_student(task_id))
  with check (private.can_student_edit_task(task_id));

-- ---------------------------------------------------------------------------
-- submission_photos: öğrenci ekler/siler, koç okur.
-- storage_path, {student_id}/{submission_id}/ ile başlamalıdır.
-- ---------------------------------------------------------------------------
create policy "submission_photos: teslimi görebilen görür"
  on public.submission_photos for select to authenticated
  using (private.can_view_submission(submission_id));

create policy "submission_photos: öğrenci kendi teslimine ekler"
  on public.submission_photos for insert to authenticated
  with check (
    private.is_submission_student(submission_id)
    and starts_with(storage_path, (select auth.uid())::text || '/' || submission_id::text || '/')
  );

create policy "submission_photos: öğrenci kendi fotoğrafını siler"
  on public.submission_photos for delete to authenticated
  using (private.is_submission_student(submission_id));

-- ---------------------------------------------------------------------------
-- comments: görevin öğrencisi (hafta yayınlanmışsa) ve koçu yazışır.
-- ---------------------------------------------------------------------------
create policy "comments: görevin öğrencisi ve koçu görür"
  on public.comments for select to authenticated
  using (private.can_view_task(task_id));

create policy "comments: görevin öğrencisi ve koçu kendi adına yazar"
  on public.comments for insert to authenticated
  with check (author_id = (select auth.uid()) and private.can_view_task(task_id));

create policy "comments: yazan düzenler"
  on public.comments for update to authenticated
  using (author_id = (select auth.uid()))
  with check (author_id = (select auth.uid()) and private.can_view_task(task_id));

create policy "comments: yazan siler"
  on public.comments for delete to authenticated
  using (author_id = (select auth.uid()));
