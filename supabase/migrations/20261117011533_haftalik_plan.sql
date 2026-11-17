-- 4. adım: haftalık plan editörü.
--
-- 1) public.copy_previous_week: "Geçen haftayı kopyala". Tek çağrıda ve atomik çalışır.
--    security invoker: çağıranın yetkileriyle ve RLS'ye tabi çalışır.
-- 2) private.guard_week_unpublish: öğrenci haftada işlem yaptıysa yayındaki hafta taslağa alınamaz.

-- ---------------------------------------------------------------------------
-- 1) Geçen haftayı kopyala
--
-- Kaynak: aynı öğrencinin p_start − 7 tarihinde başlayan haftası. Görevler 7 gün ileri kaydırılır;
-- durum "bekliyor"a döner, inceleme sonucu boşalır. Haftalık hedefler ve koçun özel notu kopyalanmaz.
-- Hedef hafta yoksa taslak olarak açılır. Hedef haftada görev varsa p_append = true olmadıkça hata verir.
-- Hedef hafta satırı kilitlenir: aynı anda gelen iki çağrı görevleri iki kez kopyalayamaz.
--
-- Hata kodları:
--   42501  çağıran bu öğrencinin koçu değil
--   YK001  geçen hafta yok veya boş (hedef hafta da açılmamış olur)
--   YK002  hedef haftada görev var ve p_append = false
-- Dönen değer: kopyalanan görev sayısı.
-- ---------------------------------------------------------------------------
create function public.copy_previous_week(p_student uuid, p_start date, p_append boolean default false)
returns integer
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_source uuid;
  v_target uuid;
  v_count  integer;
begin
  if p_student is null or p_start is null then
    raise exception 'Öğrenci ve hafta başlangıcı gerekli' using errcode = '22004';
  end if;

  if not private.is_coach_of(p_student) then
    raise exception 'Bu öğrencinin planını yalnızca koçu değiştirebilir' using errcode = '42501';
  end if;

  -- Hedef hafta: yoksa aç, sonra kilitle.
  insert into public.weeks (student_id, start_date)
  values (p_student, p_start)
  on conflict (student_id, start_date) do nothing;

  select id into v_target
  from public.weeks
  where student_id = p_student and start_date = p_start
  for update;

  select w.id into v_source
  from public.weeks w
  where w.student_id = p_student
    and w.start_date = p_start - 7
    and exists (select 1 from public.tasks t where t.week_id = w.id);

  if v_source is null then
    raise exception 'Geçen hafta boş' using errcode = 'YK001';
  end if;

  if not p_append and exists (select 1 from public.tasks where week_id = v_target) then
    raise exception 'Bu haftada zaten görev var' using errcode = 'YK002';
  end if;

  -- Her gün için sıralama, o günün mevcut görevlerinin ardından devam eder.
  insert into public.tasks (
    week_id, student_id, date, exam, subject, topic, type,
    target_questions, target_minutes, resource, description, photo_required, sort_order
  )
  select
    v_target, t.student_id, t.date + 7, t.exam, t.subject, t.topic, t.type,
    t.target_questions, t.target_minutes, t.resource, t.description, t.photo_required,
    coalesce(
      (select max(x.sort_order) + 1 from public.tasks x where x.week_id = v_target and x.date = t.date + 7),
      0
    ) + (row_number() over (partition by t.date order by t.sort_order, t.created_at, t.id))::integer - 1
  from public.tasks t
  where t.week_id = v_source;

  get diagnostics v_count = row_count;
  return v_count;
end
$$;

comment on function public.copy_previous_week(uuid, date, boolean) is
  'Geçen haftanın görevlerini 7 gün kaydırarak kopyalar (durumlar sıfırlanır). security invoker, RLS''ye tabidir.';

revoke all on function public.copy_previous_week(uuid, date, boolean) from public, anon;
grant execute on function public.copy_previous_week(uuid, date, boolean) to authenticated;

-- ---------------------------------------------------------------------------
-- 2) 23514: yayındaki hafta, öğrenci işlem yaptıysa taslağa alınamaz
--
-- "İşlem": haftada durumu "bekliyor" dışında olan bir görev, bir teslim veya öğrencinin yazdığı bir yorum.
-- Aksi hâlde öğrencinin kendi teslimleri ve yorumları (yayın şartına bağlı RLS yüzünden) gözünden kaybolur.
-- Veri kuralı olduğu için her rol için geçerlidir.
-- ---------------------------------------------------------------------------
create function private.guard_week_unpublish()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if old.status = 'published' and new.status = 'draft' and exists (
    select 1
    from public.tasks t
    where t.week_id = old.id
      and (
        t.status <> 'bekliyor'
        or exists (select 1 from public.submissions s where s.task_id = t.id)
        or exists (select 1 from public.comments c where c.task_id = t.id and c.author_id = old.student_id)
      )
  ) then
    raise exception 'Öğrenci bu haftada işlem yaptığı için plan taslağa alınamaz'
      using errcode = '23514';
  end if;

  return new;
end
$$;

create trigger guard_week_unpublish
  before update of status on public.weeks
  for each row execute function private.guard_week_unpublish();

revoke all on function private.guard_week_unpublish() from public, anon, authenticated;
