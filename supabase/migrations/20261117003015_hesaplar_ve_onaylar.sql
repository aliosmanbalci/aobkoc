-- 3. adım: hesap açma ve KVKK onayları.
--
-- 1) app_metadata → profiles eşitlemesi
--    Supabase Auth'un yönetici API'si (auth.admin.createUser) kullanıcı satırını önce açar,
--    app_metadata'yı ardından ayrı bir UPDATE ile yazar. Bu yüzden on_auth_user_created trigger'ı
--    rolü ve koçu göremez. Aşağıdaki trigger, app_metadata'daki role/coach_id değiştiğinde
--    profili günceller. Kaynak yine yalnızca app_metadata'dır (user_metadata'ya güvenilmez).
--
-- 2) consents: aydınlatma metni, açık rıza ve (18 yaş altı için) veli onayı kaydı.
--    Kayıt bir kanıttır: kullanıcı yalnızca kendi adına ekler, kimse değiştiremez veya silemez.
--    Kullanıcı (öğrenci) silinince onayları da silinir.

-- ---------------------------------------------------------------------------
-- 1) app_metadata eşitlemesi
-- ---------------------------------------------------------------------------
create function private.sync_app_metadata()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  update public.profiles p
  set
    role = coalesce(nullif(new.raw_app_meta_data ->> 'role', '')::public.user_role, p.role),
    coach_id = nullif(new.raw_app_meta_data ->> 'coach_id', '')::uuid
  where p.id = new.id;
  return new;
end
$$;

create trigger on_auth_user_app_metadata_changed
  after update of raw_app_meta_data on auth.users
  for each row
  when (
    old.raw_app_meta_data -> 'role' is distinct from new.raw_app_meta_data -> 'role'
    or old.raw_app_meta_data -> 'coach_id' is distinct from new.raw_app_meta_data -> 'coach_id'
  )
  execute function private.sync_app_metadata();

revoke all on function private.sync_app_metadata() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 2) consents
-- ---------------------------------------------------------------------------
create table public.consents (
  id               uuid primary key default gen_random_uuid(),
  user_id          uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  version          text not null check (btrim(version) <> ''),
  explicit_consent boolean not null check (explicit_consent),
  is_minor         boolean not null,
  parent_consent   boolean not null default false,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now(),
  constraint consents_parent_consent_for_minor check (not is_minor or parent_consent)
);
comment on table public.consents is
  'KVKK aydınlatma metni, açık rıza ve 18 yaş altı için veli onayı kayıtları. version: onaylanan metnin sürümü.';
create index consents_user_id_idx on public.consents (user_id);

create trigger set_updated_at before update on public.consents
  for each row execute function private.set_updated_at();

alter table public.consents enable row level security;

-- Onay kayıtları değiştirilemez ve silinemez (yalnızca kullanıcı silinince cascade ile gider).
revoke update, delete, truncate on public.consents from authenticated;
revoke all on public.consents from anon;

create policy "consents: kendisi ve koçu görür"
  on public.consents for select to authenticated
  using (user_id = (select auth.uid()) or private.is_coach_of(user_id));

create policy "consents: kullanıcı kendi adına ekler"
  on public.consents for insert to authenticated
  with check (user_id = (select auth.uid()));
