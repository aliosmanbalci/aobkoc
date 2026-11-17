-- Faz 1 veritabanı şeması: enum'lar, tablolar, kısıtlar, indeksler,
-- updated_at trigger'ı ve yeni kullanıcı için profil açan trigger.
-- Yetki (RLS) kuralları 20261117001309_rls.sql, doğrulama trigger'ları 20261117001311_dogrulamalar.sql içindedir.

-- Yetki yardımcıları ve trigger fonksiyonları için API'ye açılmayan şema.
create schema if not exists private;

-- ---------------------------------------------------------------------------
-- Enum'lar
-- ---------------------------------------------------------------------------
create type public.user_role as enum ('coach', 'student', 'parent');
create type public.student_field as enum ('SAY', 'EA', 'SOZ', 'DIL');
create type public.exam_type as enum ('TYT', 'AYT', 'YDT');
create type public.task_type as enum (
  'konu_calisma', 'soru_cozumu', 'tekrar', 'video_ders', 'deneme', 'paragraf_okuma', 'diger'
);
create type public.task_status as enum ('bekliyor', 'tamamlandi', 'kismen', 'yapilamadi');
create type public.review_status as enum ('onaylandi', 'tekrar_et');
create type public.week_status as enum ('draft', 'published');

-- ---------------------------------------------------------------------------
-- Yardımcılar
-- ---------------------------------------------------------------------------

-- "Bugün", Türkiye saatine göre.
create function public.today_tr()
returns date
language sql
stable
set search_path = ''
as $$
  select (now() at time zone 'Europe/Istanbul')::date
$$;

-- updated_at sütununu her güncellemede yeniler.
create function private.set_updated_at()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  new.updated_at := now();
  return new;
end
$$;

-- ---------------------------------------------------------------------------
-- profiles
-- ---------------------------------------------------------------------------
create table public.profiles (
  id             uuid primary key references auth.users (id) on delete cascade,
  role           public.user_role not null default 'student',
  full_name      text not null default '',
  phone          text,
  coach_id       uuid references public.profiles (id),
  grade          text,
  field          public.student_field,
  target         text,
  week_start_day smallint not null default 1 check (week_start_day between 1 and 7),
  exam_date      date,
  archived       boolean not null default false,
  created_at     timestamptz not null default now(),
  updated_at     timestamptz not null default now()
);
comment on column public.profiles.week_start_day is '1 = Pazartesi … 7 = Pazar';
create index profiles_coach_id_idx on public.profiles (coach_id);

-- ---------------------------------------------------------------------------
-- weeks
-- ---------------------------------------------------------------------------
create table public.weeks (
  id         uuid primary key default gen_random_uuid(),
  student_id uuid not null references public.profiles (id) on delete cascade,
  start_date date not null,
  status     public.week_status not null default 'draft',
  goals      text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (student_id, start_date)
);

-- Koçun özel notu. Öğrenciye hiçbir koşulda gösterilmez; bu yüzden weeks'ten ayrı tablodadır.
create table public.week_coach_notes (
  id         uuid primary key default gen_random_uuid(),
  week_id    uuid not null unique references public.weeks (id) on delete cascade,
  body       text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- tasks
-- ---------------------------------------------------------------------------
create table public.tasks (
  id               uuid primary key default gen_random_uuid(),
  week_id          uuid not null references public.weeks (id) on delete cascade,
  student_id       uuid not null references public.profiles (id) on delete cascade,
  date             date not null,
  exam             public.exam_type,
  subject          text not null,
  topic            text,
  type             public.task_type not null default 'diger',
  target_questions integer check (target_questions >= 0),
  target_minutes   integer check (target_minutes >= 0),
  resource         text,
  description      text not null,
  photo_required   boolean not null default false,
  sort_order       integer not null default 0,
  status           public.task_status not null default 'bekliyor',
  review_status    public.review_status,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);
create index tasks_week_id_idx on public.tasks (week_id);
create index tasks_student_id_date_idx on public.tasks (student_id, date);

-- ---------------------------------------------------------------------------
-- submissions
-- ---------------------------------------------------------------------------
create table public.submissions (
  id               uuid primary key default gen_random_uuid(),
  task_id          uuid not null unique references public.tasks (id) on delete cascade,
  solved           integer check (solved >= 0),
  correct          integer check (correct >= 0),
  wrong            integer check (wrong >= 0),
  blank            integer check (blank >= 0),
  minutes          integer check (minutes >= 0),
  note             text,
  reason_if_failed text,
  net              numeric generated always as (
    case
      when correct is null and wrong is null then null
      else coalesce(correct, 0) - coalesce(wrong, 0) / 4.0
    end
  ) stored,
  submitted_at     timestamptz not null default now(),
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

create table public.submission_photos (
  id            uuid primary key default gen_random_uuid(),
  submission_id uuid not null references public.submissions (id) on delete cascade,
  storage_path  text not null unique,
  width         integer,
  height        integer,
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now()
);
create index submission_photos_submission_id_idx on public.submission_photos (submission_id);

-- ---------------------------------------------------------------------------
-- comments
-- ---------------------------------------------------------------------------
create table public.comments (
  id         uuid primary key default gen_random_uuid(),
  task_id    uuid not null references public.tasks (id) on delete cascade,
  author_id  uuid not null default auth.uid() references public.profiles (id),
  body       text not null check (btrim(body) <> ''),
  read_at    timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index comments_task_id_idx on public.comments (task_id);
create index comments_author_id_idx on public.comments (author_id);

-- ---------------------------------------------------------------------------
-- updated_at trigger'ları
-- ---------------------------------------------------------------------------
create trigger set_updated_at before update on public.profiles
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.weeks
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.week_coach_notes
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.tasks
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.submissions
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.submission_photos
  for each row execute function private.set_updated_at();
create trigger set_updated_at before update on public.comments
  for each row execute function private.set_updated_at();

-- ---------------------------------------------------------------------------
-- Yeni kullanıcı → profiles satırı
-- role ve coach_id yalnızca raw_app_meta_data'dan okunur (yalnızca sunucu/service role yazabilir).
-- raw_user_meta_data'yı kullanıcı kendisi değiştirebildiği için oradan yalnızca ad alınır.
-- ---------------------------------------------------------------------------
create function private.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  insert into public.profiles (id, role, coach_id, full_name)
  values (
    new.id,
    coalesce(nullif(new.raw_app_meta_data ->> 'role', ''), 'student')::public.user_role,
    nullif(new.raw_app_meta_data ->> 'coach_id', '')::uuid,
    coalesce(new.raw_user_meta_data ->> 'full_name', '')
  );
  return new;
end
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function private.handle_new_user();
