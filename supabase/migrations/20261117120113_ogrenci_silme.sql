-- "Öğrenciyi sil" (KVKK): koç, arşivdeki öğrencisinin tüm verisini kalıcı olarak siler.
--
-- Silme sunucuda yapılır (src/app/koc/ogrenci/[id]/(sekmeler)/profil/actions.ts → ogrenciSil):
--   1) yetki kontrolü koçun oturumuyla (RLS), 2) depodaki {öğrenci}/ klasörü (Storage API, admin),
--   3) auth kullanıcısı (admin) → veritabanı satırları cascade ile gider, 4) klasör bir kez daha süpürülür,
--   5) auth denetim kayıtları temizlenir (public.purge_auth_audit_log), 6) kişisel verisiz silme kaydı yazılır.
-- Bu migration yalnızca 5. ve 6. adımın veritabanı tarafıdır; cascade zinciri 1. adımdaki şemadadır.

-- ---------------------------------------------------------------------------
-- 0) Yorumun yazarı silinince yorum da gider
--   comments.author_id bağı "no action" idi: öğrencinin yazdığı yorum, öğrencinin hesabı silinirken
--   (görev → yorum cascade'i tamamlanmadan önce denetlendiği için) silmeyi 23503 ile ENGELLİYORDU.
--   Öğrencinin yorumları yalnızca kendi görevlerindedir; zaten silinecek veriler.
-- ---------------------------------------------------------------------------
alter table public.comments
  drop constraint comments_author_id_fkey,
  add constraint comments_author_id_fkey
    foreign key (author_id) references public.profiles (id) on delete cascade;

-- ---------------------------------------------------------------------------
-- 1) Silme kaydı
--   Kişisel veri içermez: öğrencinin adı, e-postası, telefonu ve kimliği (uuid) TUTULMAZ.
--   Yalnızca hangi koçun ne zaman bir öğrenci sildiği, öğrencinin KVKK onay kaydı olup olmadığı
--   ve kaç fotoğraf dosyasının silindiği.
-- ---------------------------------------------------------------------------
create table public.student_deletions (
  id          uuid primary key default gen_random_uuid(),
  coach_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  deleted_at  timestamptz not null default now(),
  had_consent boolean not null,
  photo_count integer not null check (photo_count >= 0),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
comment on table public.student_deletions is
  'Silinen öğrencilerin kişisel veri içermeyen kaydı (KVKK). Öğrencinin adı, iletişim bilgisi ve kimliği tutulmaz.';
create index student_deletions_coach_id_idx on public.student_deletions (coach_id);

create trigger set_updated_at before update on public.student_deletions
  for each row execute function private.set_updated_at();

alter table public.student_deletions enable row level security;

-- Kayıtlar değiştirilemez ve silinemez (yalnızca koç silinirse cascade ile gider).
revoke all on public.student_deletions from anon;
revoke update, delete, truncate on public.student_deletions from authenticated;

create policy "student_deletions: koç kendi kayıtlarını görür"
  on public.student_deletions for select to authenticated
  using (coach_id = (select auth.uid()));

create policy "student_deletions: koç kendi adına ekler"
  on public.student_deletions for insert to authenticated
  with check (
    coach_id = (select auth.uid())
    and exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.role = 'coach')
  );

-- ---------------------------------------------------------------------------
-- 2) Auth denetim kayıtlarının temizlenmesi
--   Supabase Auth her giriş/çıkış/davet/silme işlemini auth.audit_log_entries'e yazar; kayıtlarda kişinin
--   adı ve e-postası vardır ve hesap silinince bu kayıtlar KALIR. Hesap silindikten sonra (hesap silme de bir
--   kayıt yazar) bu fonksiyonla o kişiye ait/onun hakkındaki kayıtlar silinir.
--   Yalnızca secret key (service_role) ile çağrılır. Silinen satır sayısını döndürür.
-- ---------------------------------------------------------------------------
-- Denetim kaydı bu kişiye ait mi / onun hakkında mı? (kimlik veya e-posta; e-posta büyük/küçük harf duyarsız)
create function private.audit_entry_matches(p_payload json, p_user uuid, p_email text)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select p_payload ->> 'actor_id' = p_user::text
      or p_payload -> 'traits' ->> 'user_id' = p_user::text
      or (nullif(lower(btrim(p_email)), '') is not null and (
            lower(p_payload ->> 'actor_username') = lower(btrim(p_email))
         or lower(p_payload -> 'traits' ->> 'user_email') = lower(btrim(p_email))))
$$;
revoke all on function private.audit_entry_matches(json, uuid, text) from public, anon, authenticated;

create function public.purge_auth_audit_log(p_user uuid, p_email text default null)
returns integer
language plpgsql
volatile
security definer
set search_path = ''
as $$
declare
  n integer;
begin
  if p_user is null then
    raise exception 'kullanıcı gerekli' using errcode = '22023';
  end if;
  -- Hesap hâlâ varsa temizlenmez (yalnızca silinmiş kişinin kayıtları).
  if exists (select 1 from auth.users u where u.id = p_user) then
    raise exception 'kullanıcı hâlâ var' using errcode = '55000';
  end if;

  delete from auth.audit_log_entries a
  where private.audit_entry_matches(a.payload, p_user, p_email);
  get diagnostics n = row_count;
  return n;
end
$$;

revoke all on function public.purge_auth_audit_log(uuid, text) from public, anon, authenticated;
grant execute on function public.purge_auth_audit_log(uuid, text) to service_role;

-- Yalnızca sayar (scripts/ogrenci-izini-denetle.mjs: silmeden sonra hiçbir kayıt kalmadığını göstermek için).
create function public.auth_audit_log_count(p_user uuid, p_email text default null)
returns integer
language sql
stable
security definer
set search_path = ''
as $$
  select count(*)::integer from auth.audit_log_entries a
  where private.audit_entry_matches(a.payload, p_user, p_email)
$$;

revoke all on function public.auth_audit_log_count(uuid, text) from public, anon, authenticated;
grant execute on function public.auth_audit_log_count(uuid, text) to service_role;
