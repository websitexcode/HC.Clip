create schema if not exists private;
revoke all on schema private from public;
grant usage on schema private to anon, authenticated;

create or replace function private.is_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.profiles
    where id = (select auth.uid()) and role = 'admin'
  );
$$;

revoke all on function private.is_admin() from public;
grant execute on function private.is_admin() to anon, authenticated;

drop policy if exists "Profiles are viewable by owner or admin" on public.profiles;
create policy "Profiles are viewable by owner or admin"
  on public.profiles for select
  using (auth.uid() = id or private.is_admin());

drop policy if exists "Published videos are public" on public.videos;
create policy "Published videos are public"
  on public.videos for select
  using (status = 'published' or private.is_admin());

drop policy if exists "Admins insert videos" on public.videos;
create policy "Admins insert videos"
  on public.videos for insert
  with check (private.is_admin());

drop policy if exists "Admins update videos" on public.videos;
create policy "Admins update videos"
  on public.videos for update
  using (private.is_admin())
  with check (private.is_admin());

drop policy if exists "Admins delete videos" on public.videos;
create policy "Admins delete videos"
  on public.videos for delete
  using (private.is_admin());

drop policy if exists "Admins upload video assets" on storage.objects;
create policy "Admins upload video assets"
  on storage.objects for insert
  with check (bucket_id = 'video-assets' and private.is_admin());

drop policy if exists "Admins update video assets" on storage.objects;
create policy "Admins update video assets"
  on storage.objects for update
  using (bucket_id = 'video-assets' and private.is_admin())
  with check (bucket_id = 'video-assets' and private.is_admin());

drop policy if exists "Admins delete video assets" on storage.objects;
create policy "Admins delete video assets"
  on storage.objects for delete
  using (bucket_id = 'video-assets' and private.is_admin());

drop policy if exists "Admins read video assets" on storage.objects;
create policy "Admins read video assets"
  on storage.objects for select
  using (bucket_id = 'video-assets' and private.is_admin());

revoke all on function public.handle_new_user() from public, anon, authenticated;
drop function if exists public.is_admin();