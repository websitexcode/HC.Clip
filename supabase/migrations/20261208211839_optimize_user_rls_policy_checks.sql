drop policy if exists "Profiles are viewable by owner or admin" on public.profiles;
create policy "Profiles are viewable by owner or admin"
  on public.profiles for select
  using ((select auth.uid()) = id or (select private.is_admin()));

drop policy if exists "Users manage own favorites" on public.favorites;
create policy "Users manage own favorites"
  on public.favorites for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

drop policy if exists "Users manage own watch progress" on public.watch_progress;
create policy "Users manage own watch progress"
  on public.watch_progress for all
  using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);