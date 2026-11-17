-- Davet / şifre yenileme sayfasında hesabın e-postasını göstermek (9. adım).
--
-- Neden: /davet ve /sifre-yenile formunda yalnızca şifre alanları vardı. iPhone (iCloud Anahtar Zinciri)
-- şifreyi kullanıcı adı olmadan kaydediyor, girişte otomatik dolduramıyordu. Form artık hesabın e-postasını
-- salt okunur bir "username" alanında gösterir.
--
-- Bağlantıdaki kod (generateLink'in hashed_token'ı) Supabase Auth'ta auth.users.recovery_token'da saklanır.
-- Bu fonksiyon kodu yalnızca okur, KULLANMAZ: kod yine yalnızca form gönderilince verifyOtp ile harcanır
-- (WhatsApp önizlemesi kodu tüketmesin kuralı korunur). Süresi dolmuş (24 saat, otp_expiry) veya yerine yenisi
-- üretilmiş kod için null döner.
--
-- Yalnızca secret key (service_role) çağırabilir; sayfa sunucuda çağırır, e-posta yalnızca form alanına yazılır
-- (sayfa başlığı ve meta etiketlerinde yok, sayfa önbelleğe alınmaz).

create function public.recovery_link_email(p_token_hash text)
returns text
language sql
stable
security definer
set search_path = ''
as $$
  select u.email::text
  from auth.users u
  where coalesce(p_token_hash, '') <> ''
    and u.recovery_token = p_token_hash
    and u.recovery_sent_at > now() - interval '24 hours'
    and u.deleted_at is null
  limit 1
$$;

revoke all on function public.recovery_link_email(text) from public, anon, authenticated;
grant execute on function public.recovery_link_email(text) to service_role;
