-- 6. adım: teslim formu ve fotoğraf yükleme.
--
-- 1) submissions: sayıların tutarlılığı ve üst sınırlar (CHECK).
-- 2) Yetki yardımcıları: teslim kilidi ve depo yolları.
-- 3) submission_photos politikaları: 2 gün kilidi; satır, depoda var olan bir dosyayı göstermeli.
-- 4) Depo (storage) politikaları: 2 gün kilidi, 10 fotoğraf sınırı; veritabanında kaydı duran dosya silinemez.
-- 5) YK005: tamamlanmış ve fotoğraf zorunlu görevin son fotoğrafı silinemez.
-- 6) set_task_status: durum + teslim ayrıntıları tek çağrıda (atomik).
-- 7) open_submission ve delete_submission_photo.
-- 8) guard_week_unpublish: boş teslim satırı "öğrenci işlem yaptı" sayılmaz.
-- 9) Bucket yalnızca JPEG, 2 MB; yetim dosya listesi (yalnızca secret key).
--
-- Fotoğraf akışı (tarayıcı):
--   open_submission(görev) → depoya {öğrenci}/{teslim}/{uuid}.jpg yükle → submission_photos satırı ekle.
--   Satır eklenemezse dosya hemen silinir. Silme ters sırada: önce satır (delete_submission_photo), sonra dosya.
--   Arada kalan dosyalar public.orphan_photo_objects ile bulunur ve scripts/yetim-fotograflari-temizle.mjs ile silinir.

-- ---------------------------------------------------------------------------
-- 1) Sayılar
--   Doğru, yanlış veya boştan biri doluysa çözülen de dolu olmalı ve D + Y + B ≤ çözülen.
--   Sınırlar: soru ≤ 1000, süre ≤ 1440 dk (bir gün), not ≤ 1000, neden ≤ 500 karakter.
--   (Boş değerler CHECK'i geçer; sütunlardaki ">= 0" kısıtları zaten var.)
-- ---------------------------------------------------------------------------
alter table public.submissions
  add constraint submissions_sayilar_tutarli check (
    (solved is not null or (correct is null and wrong is null and blank is null))
    and (solved is null or coalesce(correct, 0) + coalesce(wrong, 0) + coalesce(blank, 0) <= solved)
  ),
  add constraint submissions_ust_sinirlar check (
    solved <= 1000
    and minutes <= 1440
    and char_length(note) <= 1000
    and char_length(reason_if_failed) <= 500
  );

-- ---------------------------------------------------------------------------
-- 2) Yetki yardımcıları
-- ---------------------------------------------------------------------------

-- Öğrenci bu teslimi değiştirebilir mi (görevin öğrencisi, hafta yayında, 2 gün kilidi açık)?
create function private.can_student_edit_submission(p_submission uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.submissions s
    where s.id = p_submission and private.can_student_edit_task(s.task_id)
  )
$$;

-- Depo yolu "{giriş yapan öğrenci}/{teslim uuid}/{dosya}" biçimindeyse teslimin kimliği, değilse null.
create function private.own_photo_submission(p_name text)
returns uuid
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  f text[] := storage.foldername(p_name);
begin
  if array_length(f, 1) is distinct from 2
     or f[1] is distinct from (select auth.uid())::text
     or f[2] !~ '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$' then
    return null;
  end if;
  return f[2]::uuid;
end
$$;

-- Depoda bu yolda bir fotoğraf dosyası var mı?
create function private.photo_object_exists(p_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (select 1 from storage.objects where bucket_id = 'submission-photos' and name = p_name)
$$;

-- Öğrenci bu yola dosya yükleyebilir mi: kendi kilitsiz teslimi ve teslimde 10'dan az fotoğraf var.
create function private.can_student_upload_photo(p_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_submission uuid := private.own_photo_submission(p_name);
begin
  return v_submission is not null
    and private.can_student_edit_submission(v_submission)
    and (select count(*) from public.submission_photos where submission_id = v_submission) < 10;
end
$$;

-- Öğrenci bu dosyayı silebilir mi: kendi klasöründe, veritabanında kaydı yok ve
-- teslim kilitsiz (ya da teslim artık yok: dosya zaten yetimdir).
create function private.can_student_delete_photo_object(p_name text)
returns boolean
language plpgsql
stable
security definer
set search_path = ''
as $$
declare
  v_submission uuid := private.own_photo_submission(p_name);
begin
  return v_submission is not null
    and not exists (select 1 from public.submission_photos where storage_path = p_name)
    and (
      not exists (select 1 from public.submissions where id = v_submission)
      or private.can_student_edit_submission(v_submission)
    );
end
$$;

revoke all on function
  private.can_student_edit_submission(uuid),
  private.own_photo_submission(text),
  private.photo_object_exists(text),
  private.can_student_upload_photo(text),
  private.can_student_delete_photo_object(text)
from public, anon;
grant execute on function
  private.can_student_edit_submission(uuid),
  private.own_photo_submission(text),
  private.photo_object_exists(text),
  private.can_student_upload_photo(text),
  private.can_student_delete_photo_object(text)
to authenticated;

-- ---------------------------------------------------------------------------
-- 3) submission_photos politikaları
-- ---------------------------------------------------------------------------
drop policy "submission_photos: öğrenci kendi teslimine ekler" on public.submission_photos;
drop policy "submission_photos: öğrenci kendi fotoğrafını siler" on public.submission_photos;

create policy "submission_photos: öğrenci kendi kilitsiz teslimine ekler"
  on public.submission_photos for insert to authenticated
  with check (
    private.can_student_edit_submission(submission_id)
    and private.own_photo_submission(storage_path) = submission_id
    and private.photo_object_exists(storage_path)
  );

create policy "submission_photos: öğrenci kendi kilitsiz fotoğrafını siler"
  on public.submission_photos for delete to authenticated
  using (private.can_student_edit_submission(submission_id));

-- ---------------------------------------------------------------------------
-- 4) Depo politikaları (okuma politikaları değişmedi)
-- ---------------------------------------------------------------------------
drop policy "submission-photos: öğrenci kendi klasörüne yükler" on storage.objects;
drop policy "submission-photos: öğrenci kendi klasöründen siler" on storage.objects;

create policy "submission-photos: öğrenci kendi kilitsiz teslimine yükler"
  on storage.objects for insert to authenticated
  with check (bucket_id = 'submission-photos' and private.can_student_upload_photo(name));

create policy "submission-photos: öğrenci kaydı olmayan dosyasını siler"
  on storage.objects for delete to authenticated
  using (bucket_id = 'submission-photos' and private.can_student_delete_photo_object(name));

-- ---------------------------------------------------------------------------
-- 5) YK005: tamamlanmış ve fotoğraf zorunlu görevin son fotoğrafı silinemez
--
-- Öğrenci önce durumu değiştirmelidir. Görev veya teslim silinirken (cascade, ör. öğrenci silinince)
-- üst satır artık görünmez; kural o zaman çalışmaz ve silme engellenmez.
-- ---------------------------------------------------------------------------
create function private.check_last_required_photo()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if exists (
       select 1
       from public.submissions s
       join public.tasks t on t.id = s.task_id
       where s.id = old.submission_id
         and t.status = 'tamamlandi'
         and t.photo_required
     )
     and not exists (
       select 1 from public.submission_photos p
       where p.submission_id = old.submission_id and p.id <> old.id
     ) then
    raise exception 'Tamamlanmış ve fotoğraf isteyen görevin son fotoğrafı silinemez'
      using errcode = 'YK005';
  end if;

  return old;
end
$$;

create trigger check_last_required_photo
  before delete on public.submission_photos
  for each row execute function private.check_last_required_photo();

revoke all on function private.check_last_required_photo() from public, anon, authenticated;

-- ---------------------------------------------------------------------------
-- 6) set_task_status: durum, "Yapılamadı" nedeni ve teslim ayrıntıları tek çağrıda
--
-- p_details null  → yalnızca durum (ve neden) değişir; sayı, süre, not ve fotoğraflara dokunulmaz.
-- p_details dolu  → {"solved", "correct", "wrong", "blank", "minutes", "note"} anahtarları yazılır;
--                   eksik anahtar boş (null) demektir.
-- yapilamadi      → neden zorunlu; çözülen, doğru, yanlış, boş ve süre silinir (ekranda gizlenip
--                   veritabanında kalan veri olmasın). Not ve fotoğraflar kalır; p_details doluysa not
--                   oradan alınır.
-- Sonunda teslim satırı tamamen boş kaldıysa silinir.
--
-- Hata kodları:
--   P0002  görev yok, öğrencinin değil veya hafta yayında değil
--   42501  görev kilitli (2 günden eski) — guard_task_update / RLS
--   YK003  fotoğraf zorunlu görev fotoğrafsız tamamlanamaz — check_photo_required
--   YK004  "Yapılamadı" için neden gerekli
--   YK006  sayılar tutarsız (D/Y/B var ama çözülen yok, ya da D + Y + B > çözülen)
--   22001  neden > 500 veya not > 1000 karakter
--   22003  sayı üst sınırı aşıyor (soru > 1000, süre > 1440)
--   22023  ayrıntı biçimi geçersiz (nesne değil, sayı negatif/kesirli/metin)
-- ---------------------------------------------------------------------------

-- p_details içindeki bir sayı: boş/null → null; negatif olmayan tam sayı değilse 22023.
create function private.details_int(p_details jsonb, p_key text)
returns integer
language plpgsql
immutable
set search_path = ''
as $$
declare
  v jsonb := p_details -> p_key;
  n numeric;
begin
  if v is null or jsonb_typeof(v) = 'null' then
    return null;
  end if;
  if jsonb_typeof(v) <> 'number' then
    raise exception 'Geçersiz sayı: %', p_key using errcode = '22023';
  end if;
  n := (v #>> '{}')::numeric;
  if n < 0 or n <> trunc(n) then
    raise exception 'Geçersiz sayı: %', p_key using errcode = '22023';
  end if;
  if n > 100000 then
    raise exception 'Sayı çok büyük: %', p_key using errcode = '22003';
  end if;
  return n::integer;
end
$$;

revoke all on function private.details_int(jsonb, text) from public, anon;
grant execute on function private.details_int(jsonb, text) to authenticated;

drop function public.set_task_status(uuid, public.task_status, text);

create function public.set_task_status(
  p_task uuid,
  p_status public.task_status,
  p_reason text default null,
  p_details jsonb default null
)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_reason  text := nullif(btrim(coalesce(p_reason, '')), '');
  v_details boolean := p_details is not null;
  v_solved  integer;
  v_correct integer;
  v_wrong   integer;
  v_blank   integer;
  v_minutes integer;
  v_note    text;
begin
  if p_task is null or p_status is null then
    raise exception 'Görev ve durum gerekli' using errcode = '22004';
  end if;

  if not private.is_task_student(p_task) then
    raise exception 'Görev bulunamadı' using errcode = 'P0002';
  end if;

  if p_status = 'yapilamadi' and v_reason is null then
    raise exception '"Yapılamadı" için kısa bir neden gerekli' using errcode = 'YK004';
  end if;

  if char_length(v_reason) > 500 then
    raise exception 'Neden en fazla 500 karakter olabilir' using errcode = '22001';
  end if;

  if v_details then
    if jsonb_typeof(p_details) <> 'object' then
      raise exception 'Teslim ayrıntıları geçersiz' using errcode = '22023';
    end if;
    if p_details ? 'note' and jsonb_typeof(p_details -> 'note') not in ('string', 'null') then
      raise exception 'Not geçersiz' using errcode = '22023';
    end if;

    v_note := nullif(btrim(coalesce(p_details ->> 'note', '')), '');
    if char_length(v_note) > 1000 then
      raise exception 'Not en fazla 1000 karakter olabilir' using errcode = '22001';
    end if;

    -- "Yapılamadı"da sayılar ve süre yazılmaz (aşağıda silinir); yalnızca not alınır.
    if p_status <> 'yapilamadi' then
      v_solved  := private.details_int(p_details, 'solved');
      v_correct := private.details_int(p_details, 'correct');
      v_wrong   := private.details_int(p_details, 'wrong');
      v_blank   := private.details_int(p_details, 'blank');
      v_minutes := private.details_int(p_details, 'minutes');

      if v_solved > 1000 or v_minutes > 1440 then
        raise exception 'Soru en fazla 1000, süre en fazla 1440 dakika olabilir' using errcode = '22003';
      end if;

      if (v_solved is null and coalesce(v_correct, v_wrong, v_blank) is not null)
         or coalesce(v_correct, 0) + coalesce(v_wrong, 0) + coalesce(v_blank, 0) > coalesce(v_solved, 0) then
        raise exception 'Doğru + yanlış + boş, çözülen soru sayısını geçemez' using errcode = 'YK006';
      end if;
    end if;
  end if;

  update public.tasks set status = p_status where id = p_task;

  if p_status = 'yapilamadi' then
    insert into public.submissions as s (task_id, reason_if_failed, note)
    values (p_task, v_reason, v_note)
    on conflict (task_id) do update
      set reason_if_failed = excluded.reason_if_failed,
          solved  = null,
          correct = null,
          wrong   = null,
          blank   = null,
          minutes = null,
          note    = case when v_details then excluded.note else s.note end;
  elsif v_details then
    insert into public.submissions as s (task_id, solved, correct, wrong, blank, minutes, note)
    values (p_task, v_solved, v_correct, v_wrong, v_blank, v_minutes, v_note)
    on conflict (task_id) do update
      set solved           = excluded.solved,
          correct          = excluded.correct,
          wrong            = excluded.wrong,
          blank            = excluded.blank,
          minutes          = excluded.minutes,
          note             = excluded.note,
          reason_if_failed = null,
          submitted_at     = now();
  else
    update public.submissions
    set reason_if_failed = null
    where task_id = p_task and reason_if_failed is not null;
  end if;

  delete from public.submissions s
  where s.task_id = p_task and private.is_empty_submission(s.id);
end
$$;

comment on function public.set_task_status(uuid, public.task_status, text, jsonb) is
  'Öğrencinin görev durumunu, "Yapılamadı" nedenini ve (isteğe bağlı) teslim ayrıntılarını atomik olarak kaydeder. security invoker, RLS''ye tabidir.';

revoke all on function public.set_task_status(uuid, public.task_status, text, jsonb) from public, anon;
grant execute on function public.set_task_status(uuid, public.task_status, text, jsonb) to authenticated;

-- ---------------------------------------------------------------------------
-- 7a) open_submission: fotoğraf yüklemeden önce teslim satırını açar (varsa olanı döndürür)
-- Hata kodları: P0002 (görev yok/öğrencinin değil/yayında değil), 42501 (kilitli).
-- Yükleme yarıda kalırsa geride boş satır kalabilir; boş satır koçu engellemez (guard_week_unpublish,
-- silinebilir) ve sonraki durum kaydında silinir.
-- ---------------------------------------------------------------------------
create function public.open_submission(p_task uuid)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_task is null or not private.is_task_student(p_task) then
    raise exception 'Görev bulunamadı' using errcode = 'P0002';
  end if;
  if not private.can_student_edit_task(p_task) then
    raise exception 'Bu görev kilitlendi (2 günden eski)' using errcode = '42501';
  end if;

  insert into public.submissions (task_id) values (p_task)
  on conflict (task_id) do nothing
  returning id into v_id;

  if v_id is null then
    select id into v_id from public.submissions where task_id = p_task;
  end if;

  return v_id;
end
$$;

revoke all on function public.open_submission(uuid) from public, anon;
grant execute on function public.open_submission(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 7b) delete_submission_photo: fotoğraf satırını siler, depo yolunu döndürür (dosyayı çağıran siler).
-- Teslim tamamen boş kaldıysa o da silinir.
-- Hata kodları: P0002 (fotoğraf yok/öğrencinin değil), 42501 (kilitli), YK005 (son zorunlu fotoğraf).
-- ---------------------------------------------------------------------------
create function public.delete_submission_photo(p_photo uuid)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_path       text;
  v_submission uuid;
begin
  select p.storage_path, p.submission_id into v_path, v_submission
  from public.submission_photos p
  where p.id = p_photo and private.is_submission_student(p.submission_id);

  if not found then
    raise exception 'Fotoğraf bulunamadı' using errcode = 'P0002';
  end if;
  if not private.can_student_edit_submission(v_submission) then
    raise exception 'Bu görev kilitlendi (2 günden eski)' using errcode = '42501';
  end if;

  delete from public.submission_photos where id = p_photo;

  delete from public.submissions s
  where s.id = v_submission and private.is_empty_submission(s.id);

  return v_path;
end
$$;

revoke all on function public.delete_submission_photo(uuid) from public, anon;
grant execute on function public.delete_submission_photo(uuid) to authenticated;

-- ---------------------------------------------------------------------------
-- 8) Yayındaki hafta: boş teslim satırı "öğrenci işlem yaptı" sayılmaz
-- ---------------------------------------------------------------------------
create or replace function private.guard_week_unpublish()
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
        or exists (
          select 1 from public.submissions s
          where s.task_id = t.id and not private.is_empty_submission(s.id)
        )
        or exists (select 1 from public.comments c where c.task_id = t.id and c.author_id = old.student_id)
      )
  ) then
    raise exception 'Öğrenci bu haftada işlem yaptığı için plan taslağa alınamaz'
      using errcode = '23514';
  end if;

  return new;
end
$$;

-- ---------------------------------------------------------------------------
-- 9) Bucket ve yetim dosyalar
-- Fotoğraflar tarayıcıda JPEG'e çevrilir (uzun kenar ≤ 1600 px, ~%70); 2 MB bol pay bırakır.
-- ---------------------------------------------------------------------------
update storage.buckets
set allowed_mime_types = array['image/jpeg'],
    file_size_limit = 2 * 1024 * 1024
where id = 'submission-photos';

-- Veritabanında kaydı olmayan ve belirtilen süreden eski dosyalar (silinen öğrencilerinkiler dahil).
-- Yalnızca secret key (service_role) çağırabilir; dosyalar Storage API ile silinir.
create function public.orphan_photo_objects(p_older_than interval default interval '1 day')
returns setof text
language sql
stable
security definer
set search_path = ''
as $$
  select o.name
  from storage.objects o
  where o.bucket_id = 'submission-photos'
    and o.created_at < now() - p_older_than
    and not exists (select 1 from public.submission_photos p where p.storage_path = o.name)
  order by o.name
$$;

revoke all on function public.orphan_photo_objects(interval) from public, anon, authenticated;
grant execute on function public.orphan_photo_objects(interval) to service_role;
