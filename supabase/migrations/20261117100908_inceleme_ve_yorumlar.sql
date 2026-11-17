-- 7. adım: koç paneli, teslim inceleme ve yorumlar.
--
-- 1) Haftalar çakışamaz; hafta başlangıç günü yalnızca yeni başlangıç günüyle "bu hafta" kayıtlı hiçbir
--    haftayla çakışmıyorsa değiştirilebilir (YK011). Başlangıç gününü yalnızca koç değiştirir.
-- 2) Görevler: student_activity_at (öğrencinin son işlemi), repeated_from (tekrar kopyasının kaynağı),
--    "bekleyen görev incelenmiş olamaz" kuralı ve inceleme kuyruğu indeksi.
-- 3) Öğrenci durumu veya teslimi değiştirince inceleme sonucu kendiliğinden boşalır (görev kuyruğa döner).
-- 4) public.review_task: Onayla / Tekrar et / geri al; isteğe bağlı yorum ve başka güne kopya (atomik).
-- 5) Yorumlar: en fazla 1000 karakter, düzenleme yok, yazan yalnızca okunmamış yorumunu siler;
--    read_at yalnızca public.mark_comments_read ile (yalnızca alıcı) işaretlenir.
-- 6) Son görülme: profiles.last_seen_at, yalnızca public.touch_last_seen ile yazılır.
-- 7) public.coach_student_stats: koç paneli sayaçları (tek sorgu).

-- ---------------------------------------------------------------------------
-- 1) Haftalar
-- ---------------------------------------------------------------------------
create extension if not exists btree_gist with schema extensions;

-- Aynı öğrencinin iki haftası aynı günü kapsayamaz (ör. Çarşamba 11–17 ve Pazartesi 16–22).
alter table public.weeks
  add constraint weeks_cakismaz
  exclude using gist (student_id with =, daterange(start_date, start_date + 7) with &&);

-- p_date'i içeren ve p_day gününde (1 = Pazartesi … 7 = Pazar) başlayan haftanın ilk günü (hafta.ts haftaBasi ile aynı).
create function private.week_start_for(p_date date, p_day integer)
returns date
language sql
immutable
set search_path = ''
as $$
  select p_date - ((extract(isodow from p_date)::integer - p_day + 7) % 7)
$$;

revoke all on function private.week_start_for(date, integer) from public, anon;
grant execute on function private.week_start_for(date, integer) to authenticated;

-- YK011: yeni başlangıç günüyle "bu hafta", öğrencinin kayıtlı bir haftasıyla çakışıyorsa (ya da ileride
-- kayıtlı hafta varsa) değişiklik reddedilir. Böylece mevcut ve yayındaki haftalar hiç bozulmaz.
-- Veri kuralı olduğu için her rol için geçerlidir.
-- Ad bilerek "limit_…": profiles üzerindeki BEFORE trigger'ları ada göre çalışır; yetki (guard_profile_update) önce denetlensin.
create function private.limit_week_start_day_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.week_start_day is distinct from old.week_start_day and exists (
    select 1 from public.weeks w
    where w.student_id = new.id
      and w.start_date + 6 >= private.week_start_for(public.today_tr(), new.week_start_day)
  ) then
    raise exception 'Öğrencinin bu hafta veya sonrası için kayıtlı haftası var; başlangıç günü değiştirilemez'
      using errcode = 'YK011';
  end if;
  return new;
end
$$;

create trigger limit_week_start_day_change
  before update of week_start_day on public.profiles
  for each row execute function private.limit_week_start_day_change();

-- ---------------------------------------------------------------------------
-- 6) Son görülme (profiles) — guard_profile_update burada genişletilir
-- ---------------------------------------------------------------------------
alter table public.profiles add column last_seen_at timestamptz;

-- 42501: id, role, coach_id ve last_seen_at istemciden değiştirilemez; archived ve week_start_day'i yalnızca koç değiştirir.
create or replace function private.guard_profile_update()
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

  if new.last_seen_at is distinct from old.last_seen_at then
    raise exception 'Son görülme zamanı doğrudan değiştirilemez'
      using errcode = '42501';
  end if;

  if (new.archived is distinct from old.archived or new.week_start_day is distinct from old.week_start_day)
     and not private.is_coach_of(old.id) then
    raise exception 'Arşiv durumunu ve hafta başlangıç gününü yalnızca koç değiştirebilir'
      using errcode = '42501';
  end if;

  return new;
end
$$;

-- Giriş yapan kullanıcının son görülme zamanını yazar (en fazla 5 dakikada bir).
-- Öğrenci uygulamayı açınca çağrılır; koç panelinde "son giriş" olarak görünür.
create function public.touch_last_seen()
returns void
language sql
security definer
set search_path = ''
as $$
  update public.profiles
  set last_seen_at = now()
  where id = (select auth.uid())
    and (last_seen_at is null or last_seen_at < now() - interval '5 minutes')
$$;

revoke all on function public.touch_last_seen() from public, anon;
grant execute on function public.touch_last_seen() to authenticated;

-- ---------------------------------------------------------------------------
-- 2) Görevler
-- ---------------------------------------------------------------------------
alter table public.tasks
  add column student_activity_at timestamptz,
  add column repeated_from uuid references public.tasks (id) on delete set null,
  add constraint tasks_bekleyen_incelenmez check (review_status is null or status <> 'bekliyor');

comment on column public.tasks.student_activity_at is
  'Öğrencinin bu görevde son işlem yaptığı an (durum, sayılar, süre, not, neden, fotoğraf). Yorumlar sayılmaz.';
comment on column public.tasks.repeated_from is
  '"Tekrar et" ile kopyalanan görevin kaynağı. Bir görevin en fazla bir kopyası olur.';

-- Bir görevin tek kopyası: çift tıklama iki kopya üretmez. Kopya silinirse yeniden kopyalanabilir.
create unique index tasks_repeated_from_key on public.tasks (repeated_from);

-- İnceleme kuyruğu: işaretlenmiş, incelenmemiş görevler.
create index tasks_inceleme_kuyrugu_idx on public.tasks (student_id, student_activity_at)
  where status <> 'bekliyor' and review_status is null;

create index comments_okunmamis_idx on public.comments (task_id) where read_at is null;

-- Mevcut görevler için son işlem zamanı (yaklaşık): durum değişmişse görevin, teslim varsa teslimin
-- ve fotoğrafların zamanı. Tarihlerin bozulmaması için updated_at trigger'ı bu sırada kapalıdır.
alter table public.tasks disable trigger set_updated_at;
update public.tasks t
set student_activity_at = greatest(
  case when t.status <> 'bekliyor' then t.updated_at end,
  (
    select greatest(s.updated_at, (select max(p.created_at) from public.submission_photos p where p.submission_id = s.id))
    from public.submissions s
    where s.task_id = t.id and not private.is_empty_submission(s.id)
  )
)
where t.status <> 'bekliyor'
   or exists (select 1 from public.submissions s where s.task_id = t.id and not private.is_empty_submission(s.id));
alter table public.tasks enable trigger set_updated_at;

-- ---------------------------------------------------------------------------
-- 3) Öğrenci değiştirince inceleme sonucu boşalır
-- ---------------------------------------------------------------------------

-- Durum değişince: inceleme sonucu boşalır, son işlem zamanı yenilenir.
-- Ad bilerek "track_…": guard_task_update (yalnızca durum, kilit) ve require_photo_on_complete'ten sonra çalışır;
-- öğrencinin review_status'u değiştirmesi yasak olduğu için bu değişiklik kontrollerden sonra yapılmalıdır.
create function private.track_status_change()
returns trigger
language plpgsql
security invoker
set search_path = ''
as $$
begin
  if new.status is distinct from old.status then
    new.review_status := null;
    new.student_activity_at := now();
  end if;
  return new;
end
$$;

create trigger track_status_change
  before update of status on public.tasks
  for each row execute function private.track_status_change();

-- Teslimin verisi (sayılar, süre, not, neden) değişince. Boş satırın açılıp silinmesi ve değişiklik
-- olmadan yapılan kayıt (yalnızca submitted_at) değişiklik sayılmaz.
create function private.track_submission_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_task    uuid;
  v_degisti boolean;
begin
  if tg_op = 'INSERT' then
    v_task := new.task_id;
    v_degisti := coalesce(new.solved, new.correct, new.wrong, new.blank, new.minutes) is not null
      or nullif(btrim(new.note), '') is not null
      or nullif(btrim(new.reason_if_failed), '') is not null;
  elsif tg_op = 'DELETE' then
    v_task := old.task_id;
    v_degisti := coalesce(old.solved, old.correct, old.wrong, old.blank, old.minutes) is not null
      or nullif(btrim(old.note), '') is not null
      or nullif(btrim(old.reason_if_failed), '') is not null;
  else
    v_task := new.task_id;
    v_degisti := (new.solved, new.correct, new.wrong, new.blank, new.minutes, new.note, new.reason_if_failed)
      is distinct from (old.solved, old.correct, old.wrong, old.blank, old.minutes, old.note, old.reason_if_failed);
  end if;

  if v_degisti then
    update public.tasks
    set review_status = null, student_activity_at = now()
    where id = v_task;
  end if;
  return null;
end
$$;

create trigger track_submission_change
  after insert or update or delete on public.submissions
  for each row execute function private.track_submission_change();

-- Fotoğraf eklenince veya silinince.
create function private.track_photo_change()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_submission uuid;
begin
  if tg_op = 'DELETE' then
    v_submission := old.submission_id;
  else
    v_submission := new.submission_id;
  end if;

  -- Teslim de siliniyorsa (cascade) satır artık görünmez; o durumda teslimin trigger'ı yeterlidir.
  update public.tasks t
  set review_status = null, student_activity_at = now()
  from public.submissions s
  where s.id = v_submission and t.id = s.task_id;
  return null;
end
$$;

create trigger track_photo_change
  after insert or delete on public.submission_photos
  for each row execute function private.track_photo_change();

revoke all on function
  private.limit_week_start_day_change(),
  private.guard_profile_update(),
  private.track_status_change(),
  private.track_submission_change(),
  private.track_photo_change()
from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 4) İnceleme: Onayla / Tekrar et / geri al
--
-- p_result      onaylandi | tekrar_et | null (geri al: görev kuyruğa döner)
-- p_seen        koçun ekranda gördüğü student_activity_at. Öğrenci bu arada değiştirdiyse YK007:
--               koç eski hâli onaylamış olmasın. (Geri almada denetlenmez.)
-- p_copy_date   yalnızca "Tekrar et"te: görev bu güne "Bekliyor" olarak kopyalanır (bugün veya sonrası).
--               O günü içeren hafta varsa ona (taslak olsa da) eklenir; yoksa öğrencinin başlangıç gününe göre
--               taslak hafta açılır. Kopyaya geçenler: sınav, ders, konu, tür, hedefler, kaynak, açıklama,
--               fotoğraf zorunluluğu. Geçmeyenler: durum, inceleme, teslim, yorumlar.
-- p_comment     isteğe bağlı; koçun adına görevin altına yorum olarak eklenir.
--
-- security invoker: RLS'ye tabidir. Tek çağrıda, atomik. Dönen değer: kopyanın kimliği (yoksa null).
--
-- Hata kodları:
--   P0002  görev yok veya bu koçun öğrencisinin değil
--   42501  çağıran görevin koçu değil
--   YK007  öğrenci teslimi az önce değiştirdi
--   YK008  bekleyen (işaretlenmemiş) görev incelenemez
--   YK009  kopya yalnızca "Tekrar et"te ve bugün ya da sonrası için yapılabilir
--   YK010  bu görev zaten kopyalanmış
--   YK012  kopya günü için açılacak hafta, öğrencinin başka bir haftasıyla çakışıyor
--   22001  yorum 1000 karakterden uzun
-- ---------------------------------------------------------------------------
create function public.review_task(
  p_task uuid,
  p_result public.review_status,
  p_seen timestamptz default null,
  p_copy_date date default null,
  p_comment text default null
)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  t         public.tasks%rowtype;
  v_comment text := nullif(btrim(coalesce(p_comment, '')), '');
  v_week    uuid;
  v_start   date;
  v_day     integer;
  v_copy    uuid;
begin
  if p_task is null then
    raise exception 'Görev gerekli' using errcode = '22004';
  end if;

  select * into t from public.tasks where id = p_task for update;
  if not found then
    raise exception 'Görev bulunamadı' using errcode = 'P0002';
  end if;
  if not private.is_coach_of(t.student_id) then
    raise exception 'Bu görevi yalnızca öğrencinin koçu inceleyebilir' using errcode = '42501';
  end if;

  if p_result is not null then
    if t.status = 'bekliyor' then
      raise exception 'Öğrenci bu görevi henüz işaretlemedi' using errcode = 'YK008';
    end if;
    if p_seen is distinct from t.student_activity_at then
      raise exception 'Öğrenci bu teslimi az önce değiştirdi' using errcode = 'YK007';
    end if;
  end if;

  if p_copy_date is not null then
    if p_result is distinct from 'tekrar_et' or p_copy_date < public.today_tr() then
      raise exception 'Kopya yalnızca "Tekrar et"te, bugün veya sonrası için yapılabilir' using errcode = 'YK009';
    end if;
    if exists (select 1 from public.tasks where repeated_from = p_task) then
      raise exception 'Bu görev zaten kopyalanmış' using errcode = 'YK010';
    end if;
  end if;

  if char_length(v_comment) > 1000 then
    raise exception 'Yorum en fazla 1000 karakter olabilir' using errcode = '22001';
  end if;

  update public.tasks set review_status = p_result where id = p_task;

  if v_comment is not null then
    insert into public.comments (task_id, body) values (p_task, v_comment);
  end if;

  if p_copy_date is not null then
    -- O günü içeren mevcut hafta (başlangıç günü sonradan değişmiş olabilir).
    select id into v_week
    from public.weeks
    where student_id = t.student_id and start_date between p_copy_date - 6 and p_copy_date;

    if v_week is null then
      select week_start_day into v_day from public.profiles where id = t.student_id;
      v_start := private.week_start_for(p_copy_date, v_day);

      insert into public.weeks (student_id, start_date)
      values (t.student_id, v_start)
      on conflict do nothing;

      select id into v_week from public.weeks where student_id = t.student_id and start_date = v_start;
      if v_week is null then
        raise exception 'Bu gün için açılacak hafta öğrencinin başka bir haftasıyla çakışıyor' using errcode = 'YK012';
      end if;
    end if;

    insert into public.tasks (
      week_id, student_id, date, exam, subject, topic, type,
      target_questions, target_minutes, resource, description, photo_required, sort_order, repeated_from
    )
    values (
      v_week, t.student_id, p_copy_date, t.exam, t.subject, t.topic, t.type,
      t.target_questions, t.target_minutes, t.resource, t.description, t.photo_required,
      coalesce(
        (select max(x.sort_order) + 1 from public.tasks x where x.student_id = t.student_id and x.date = p_copy_date),
        0
      ),
      p_task
    )
    returning id into v_copy;
  end if;

  return v_copy;
end
$$;

comment on function public.review_task(uuid, public.review_status, timestamptz, date, text) is
  'Koçun incelemesi (Onayla / Tekrar et / geri al), isteğe bağlı yorum ve başka güne kopya. security invoker, atomik.';

revoke all on function public.review_task(uuid, public.review_status, timestamptz, date, text) from public, anon;
grant execute on function public.review_task(uuid, public.review_status, timestamptz, date, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 5) Yorumlar
-- ---------------------------------------------------------------------------
alter table public.comments
  add constraint comments_uzunluk check (char_length(body) <= 1000);

-- Düzenleme yok: güncelleme politikası kaldırılır, böylece API'den hiçbir sütun (read_at dahil) değiştirilemez.
-- Yazar, kendi yorumunu okundu gösteremez; read_at yalnızca mark_comments_read ile yazılır.
drop policy "comments: yazan düzenler" on public.comments;

-- Yazan, yorumunu yalnızca karşı taraf okumadan silebilir.
drop policy "comments: yazan siler" on public.comments;
create policy "comments: yazan, okunmadıysa siler"
  on public.comments for delete to authenticated
  using (author_id = (select auth.uid()) and read_at is null);

-- Görevdeki, başkasının yazdığı ve henüz okunmamış yorumları okundu işaretler. Yalnızca görevi görebilen
-- (görevin öğrencisi — hafta yayındaysa — veya koçu) çağırabilir; kendi yorumlarına dokunmaz.
-- security definer: comments'te güncelleme politikası yoktur. Dönen değer: işaretlenen yorum sayısı.
-- Hata kodu: P0002 (görev yok veya görülemiyor).
create function public.mark_comments_read(p_task uuid)
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  if p_task is null or not private.can_view_task(p_task) then
    raise exception 'Görev bulunamadı' using errcode = 'P0002';
  end if;

  update public.comments
  set read_at = now()
  where task_id = p_task
    and author_id <> (select auth.uid())
    and read_at is null;

  get diagnostics v_count = row_count;
  return v_count;
end
$$;

revoke all on function public.mark_comments_read(uuid) from public, anon;
grant execute on function public.mark_comments_read(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 7) Koç paneli sayaçları
--
-- Giriş yapan koçun her öğrencisi için: incelenmeyi bekleyen görev sayısı, öğrencinin yazdığı okunmamış
-- yorum sayısı ve öğrencinin son işlemi (görev işlemi veya yorum). security invoker: RLS'ye tabidir,
-- başka koç veya öğrenci boş liste alır.
-- ---------------------------------------------------------------------------
create function public.coach_student_stats()
returns table (
  student_id       uuid,
  archived         boolean,
  pending_reviews  integer,
  unread_comments  integer,
  last_activity_at timestamptz
)
language sql
stable
security invoker
set search_path = ''
as $$
  select
    p.id,
    p.archived,
    (
      select count(*)::integer from public.tasks t
      where t.student_id = p.id and t.status <> 'bekliyor' and t.review_status is null
    ),
    (
      select count(*)::integer
      from public.comments c
      join public.tasks t on t.id = c.task_id
      where t.student_id = p.id and c.author_id = p.id and c.read_at is null
    ),
    greatest(
      (select max(t.student_activity_at) from public.tasks t where t.student_id = p.id),
      (
        select max(c.created_at)
        from public.comments c
        join public.tasks t on t.id = c.task_id
        where t.student_id = p.id and c.author_id = p.id
      )
    )
  from public.profiles p
  where p.coach_id = (select auth.uid())
    and p.role = 'student'
    and private.is_coach_of(p.id)
$$;

revoke all on function public.coach_student_stats() from public, anon;
grant execute on function public.coach_student_stats() to authenticated;
