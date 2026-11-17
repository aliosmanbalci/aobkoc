-- Teslim fotoğrafları için özel (private) bucket ve klasör bazlı erişim.
-- Dosya yolu: {student_id}/{submission_id}/{dosya_adı}
-- Fotoğraflar istemcide sıkıştırılır (uzun kenar ≤ 1600 px, JPEG ~%70); 5 MB üst sınır yeterli pay bırakır.

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'submission-photos',
  'submission-photos',
  false,
  5 * 1024 * 1024,
  array['image/jpeg', 'image/png', 'image/webp']
);

create policy "submission-photos: öğrenci kendi klasörünü okur"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'submission-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "submission-photos: koç öğrencisinin klasörünü okur"
  on storage.objects for select to authenticated
  using (
    bucket_id = 'submission-photos'
    and private.is_coach_of_text((storage.foldername(name))[1])
  );

create policy "submission-photos: öğrenci kendi klasörüne yükler"
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'submission-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );

create policy "submission-photos: öğrenci kendi klasöründen siler"
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'submission-photos'
    and (storage.foldername(name))[1] = (select auth.uid())::text
  );
