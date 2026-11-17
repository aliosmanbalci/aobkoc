-- 5. adım: öğrencinin görev durumunu işaretlemesi.
--
-- 1) private.is_empty_submission + dar silme politikası: öğrenci, kendi (kilitsiz) görevindeki
--    tamamen boş teslim satırını silebilir.
-- 2) public.set_task_status: durum ve "Yapılamadı" nedeni tek çağrıda, atomik.
-- 3) private.check_photo_required: fotoğraf zorunlu görev fotoğrafsız "Tamamlandı"ya geçemez (YK003).
--
-- Neden security definer bir fonksiyon değil de dar bir silme politikası?
--   set_task_status security invoker kalır: görevdeki RLS, "öğrenci yalnızca durumu değiştirir" kuralı
--   ve 2 gün kilidi (guard_task_update) olduğu gibi uygulanır. Security definer bir fonksiyonda
--   current_user fonksiyonun sahibi olur; o trigger'lar devre dışı kalır ve aynı kontrollerin
--   fonksiyon içinde yeniden yazılması gerekirdi. Silme politikası yalnızca hiçbir veri taşımayan
--   satırı kapsar; öğrenci API'yi doğrudan kullansa bile bu politikayla veri kaybedemez.

-- ---------------------------------------------------------------------------
-- 1) Boş teslim satırı
-- "Boş": sayılar, süre, not ve neden boş; fotoğraf yok.
-- ---------------------------------------------------------------------------
create function private.is_empty_submission(p_submission uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.submissions s
    where s.id = p_submission
      and s.solved is null
      and s.correct is null
      and s.wrong is null
      and s.blank is null
      and s.minutes is null
      and nullif(btrim(s.note), '') is null
      and nullif(btrim(s.reason_if_failed), '') is null
      and not exists (select 1 from public.submission_photos p where p.submission_id = s.id)
  )
$$;

revoke all on function private.is_empty_submission(uuid) from public, anon;
grant execute on function private.is_empty_submission(uuid) to authenticated;

create policy "submissions: öğrenci kendi boş teslimini siler"
  on public.submissions for delete to authenticated
  using (private.can_student_edit_task(task_id) and private.is_empty_submission(id));

-- ---------------------------------------------------------------------------
-- 2) Durum değiştir
--
-- Yalnızca görevin öğrencisi çağırır (hafta yayında olmalı). security invoker: RLS ve görev
-- trigger'ları (yalnızca durum, 2 gün kilidi, fotoğraf zorunluluğu) geçerlidir.
--   yapilamadi       → neden zorunlu; teslim satırı yoksa açılır, varsa nedeni güncellenir.
--   diğer durumlar   → neden silinir; satırda başka veri kalmadıysa satır tamamen silinir
--                      (boş satır, koçun görevi silmesini ve haftayı taslağa almasını engellemesin).
--
-- Hata kodları:
--   P0002  görev yok, öğrencinin değil veya hafta yayında değil
--   42501  görev kilitli (2 günden eski) — guard_task_update
--   YK003  fotoğraf zorunlu görev fotoğrafsız tamamlanamaz — check_photo_required
--   YK004  "Yapılamadı" için neden gerekli
--   22001  neden 500 karakterden uzun
-- ---------------------------------------------------------------------------
create function public.set_task_status(p_task uuid, p_status public.task_status, p_reason text default null)
returns void
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_reason text := nullif(btrim(coalesce(p_reason, '')), '');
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

  update public.tasks set status = p_status where id = p_task;

  if p_status = 'yapilamadi' then
    insert into public.submissions (task_id, reason_if_failed)
    values (p_task, v_reason)
    on conflict (task_id) do update set reason_if_failed = excluded.reason_if_failed;
  else
    update public.submissions
    set reason_if_failed = null
    where task_id = p_task and reason_if_failed is not null;

    delete from public.submissions s
    where s.task_id = p_task and private.is_empty_submission(s.id);
  end if;
end
$$;

comment on function public.set_task_status(uuid, public.task_status, text) is
  'Öğrencinin görev durumunu (ve "Yapılamadı" nedenini) atomik olarak kaydeder. security invoker, RLS''ye tabidir.';

revoke all on function public.set_task_status(uuid, public.task_status, text) from public, anon;
grant execute on function public.set_task_status(uuid, public.task_status, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3) YK003: fotoğraf zorunlu görev, fotoğraf yüklenmeden "Tamamlandı"ya geçemez
--
-- Yalnızca durum "tamamlandi"ya geçerken çalışır: koç tamamlanmış bir görevde fotoğraf
-- zorunluluğunu sonradan açarsa veya görevin başka bir alanını düzenlerse hata almaz.
-- Veri kuralı olduğu için her rol için geçerlidir.
-- (6. adım: tamamlanmış görevin son fotoğrafının silinmesi ayrıca engellenecek.)
-- ---------------------------------------------------------------------------
create function private.check_photo_required()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
begin
  if new.status = 'tamamlandi'
     and old.status is distinct from new.status
     and new.photo_required
     and not exists (
       select 1
       from public.submissions s
       join public.submission_photos p on p.submission_id = s.id
       where s.task_id = new.id
     ) then
    raise exception 'Bu görev fotoğraf yüklenmeden tamamlandı olarak işaretlenemez'
      using errcode = 'YK003';
  end if;

  return new;
end
$$;

-- Ad bilerek "require_…": aynı tablodaki BEFORE trigger'ları ada göre sırayla çalışır;
-- kilit (guard_task_update) önce denetlensin, kilitli görevde öğrenci "kilitli" mesajını görsün.
create trigger require_photo_on_complete
  before update of status on public.tasks
  for each row execute function private.check_photo_required();

revoke all on function private.check_photo_required() from public, anon, authenticated;
