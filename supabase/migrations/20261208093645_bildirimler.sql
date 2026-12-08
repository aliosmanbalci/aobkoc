-- Bildirimler I (Faz 2, 1. adım): web push abonelikleri ve "bu olay bildirildi" kaydı.
--
-- Gönderim sunucuda yapılır (src/lib/bildirim/gonder.ts): olayın kendi Server Action'ı kullanıcının oturumuyla
-- (RLS altında) başarıyla bittikten SONRA, alıcının abonelikleri secret key ile okunur ve web-push ile gönderilir.
-- Bildirimin içeriği kısa sabit cümlelerdir; yorum metni, açıklama, not veya sayı içermez.

-- ---------------------------------------------------------------------------
-- 1) Abonelikler: her cihazın (tarayıcının) bildirim adresi
--   endpoint: tarayıcı üreticisinin bildirim servisindeki adres (Apple/Google/Mozilla), tekil.
--   p256dh, auth: içeriği o cihaza şifrelemek için tarayıcının verdiği anahtarlar.
--   Kişi silinince (öğrenciyi sil → auth kullanıcısı → profiles) cascade ile gider.
-- ---------------------------------------------------------------------------
create table public.push_subscriptions (
  id         uuid primary key default gen_random_uuid(),
  user_id    uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  endpoint   text not null unique
             constraint push_subscriptions_endpoint check (endpoint like 'https://%' and char_length(endpoint) <= 1000),
  p256dh     text not null constraint push_subscriptions_p256dh check (char_length(p256dh) between 1 and 200),
  auth       text not null constraint push_subscriptions_auth check (char_length(auth) between 1 and 100),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
comment on table public.push_subscriptions is
  'Web push abonelikleri (cihaz başına). Kişi yalnızca kendininkini ekler, görür, siler; gönderim sunucuda secret key ile.';
create index push_subscriptions_user_id_idx on public.push_subscriptions (user_id);

create trigger set_updated_at before update on public.push_subscriptions
  for each row execute function private.set_updated_at();

alter table public.push_subscriptions enable row level security;

revoke all on public.push_subscriptions from anon;
-- Güncelleme yok: aynı cihazın yeniden kaydı public.save_push_subscription ile yapılır.
revoke update, truncate, references, trigger on public.push_subscriptions from authenticated;
grant select, insert, delete on public.push_subscriptions to authenticated;

create policy "push_subscriptions: kişi kendininkini görür"
  on public.push_subscriptions for select to authenticated
  using (user_id = (select auth.uid()));

create policy "push_subscriptions: kişi kendi adına ekler"
  on public.push_subscriptions for insert to authenticated
  with check (user_id = (select auth.uid()));

create policy "push_subscriptions: kişi kendininkini siler"
  on public.push_subscriptions for delete to authenticated
  using (user_id = (select auth.uid()));

-- ---------------------------------------------------------------------------
-- 2) Aboneliği kaydet (Ayarlar → Bildirimler → Aç; uygulama açılınca tazeleme)
--   Aynı cihaz (endpoint) daha önce BAŞKA bir hesapta kayıtlıysa kayıt şimdiki kişiye taşınır: bir öğrencinin
--   oturumu çıkış yapılamadan kapandıysa ve aynı tarayıcıya başka biri girdiyse, ilk kişinin bildirimleri
--   bu cihaza gitmeye devam etmesin. Bunun için security definer (başkasının satırı RLS'de görünmez).
--   Kişi başına en fazla 10 cihaz; fazlası en eskiden silinir.
--   Hatalar: 42501 (oturum yok / profil yok), 23514 (adres veya anahtar biçimi).
-- ---------------------------------------------------------------------------
create function public.save_push_subscription(p_endpoint text, p_p256dh text, p_auth text)
returns void
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_user uuid := auth.uid();
begin
  if v_user is null or not exists (select 1 from public.profiles p where p.id = v_user) then
    raise exception 'oturum yok' using errcode = '42501';
  end if;

  insert into public.push_subscriptions (user_id, endpoint, p256dh, auth)
  values (v_user, p_endpoint, p_p256dh, p_auth)
  on conflict (endpoint) do update
    set user_id = excluded.user_id, p256dh = excluded.p256dh, auth = excluded.auth, updated_at = now();

  -- Şimdi kaydedilen cihaz her zaman kalır; diğerlerinden en yeni 9'u.
  delete from public.push_subscriptions
  where id in (
    select s.id from public.push_subscriptions s
    where s.user_id = v_user and s.endpoint <> p_endpoint
    order by s.updated_at desc, s.created_at desc
    offset 9
  );
end
$$;
revoke all on function public.save_push_subscription(text, text, text) from public, anon;
grant execute on function public.save_push_subscription(text, text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 3) Bildirilen olaylar: aynı olay iki kez bildirilmesin
--   event_key örnekleri: "hafta_yayini:<hafta>" (taslağa alınıp yeniden yayınlanan hafta için ikinci bildirim yok),
--   "tekrar:<görev>:<öğrencinin son işlem anı>" (geri alıp yeniden "Tekrar et" denince ikinci bildirim yok).
--   İçinde kişisel veri yoktur (yalnızca kimlikler). Yalnızca sunucu (secret key) yazar ve okur.
-- ---------------------------------------------------------------------------
create table public.notification_events (
  id           uuid primary key default gen_random_uuid(),
  recipient_id uuid not null references public.profiles (id) on delete cascade,
  event_key    text not null unique constraint notification_events_key check (char_length(event_key) <= 200),
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
comment on table public.notification_events is
  'Bildirimi gönderilmiş olaylar (tekrarı önlemek için). Yalnızca secret key ile erişilir; kişisel veri içermez.';
create index notification_events_recipient_id_idx on public.notification_events (recipient_id);

create trigger set_updated_at before update on public.notification_events
  for each row execute function private.set_updated_at();

alter table public.notification_events enable row level security;
-- Politika yok: giriş yapmış kullanıcı ve anon hiçbir şey yapamaz.
revoke all on public.notification_events from anon, authenticated;
