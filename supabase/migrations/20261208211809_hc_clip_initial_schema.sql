-- HC.Clip initial schema. Apply with Supabase CLI or SQL Editor.
create extension if not exists pgcrypto;

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text,
  avatar_url text,
  role text not null default 'user' check (role in ('user', 'admin')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.videos (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  slug text not null unique,
  description text not null default '',
  poster_path text,
  video_path text,
  genre text not null default 'Khác',
  release_year integer,
  duration_seconds integer,
  rating text not null default 'Tất cả' check (rating in ('Tất cả', '13+', '16+', '18+')),
  status text not null default 'draft' check (status in ('draft', 'published', 'archived')),
  created_by uuid references public.profiles(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists videos_status_created_at_idx
  on public.videos(status, created_at desc);
create index if not exists videos_genre_idx on public.videos(genre);

create table if not exists public.favorites (
  user_id uuid not null references public.profiles(id) on delete cascade,
  video_id uuid not null references public.videos(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, video_id)
);

create table if not exists public.watch_progress (
  user_id uuid not null references public.profiles(id) on delete cascade,
  video_id uuid not null references public.videos(id) on delete cascade,
  position_seconds integer not null default 0 check (position_seconds >= 0),
  completed boolean not null default false,
  updated_at timestamptz not null default now(),
  primary key (user_id, video_id)
);

create or replace function public.is_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role = 'admin'
  );
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, display_name, avatar_url)
  values (
    new.id,
    coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name'),
    new.raw_user_meta_data ->> 'avatar_url'
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

alter table public.profiles enable row level security;
alter table public.videos enable row level security;
alter table public.favorites enable row level security;
alter table public.watch_progress enable row level security;

create policy "Profiles are viewable by owner or admin"
  on public.profiles for select
  using (auth.uid() = id or public.is_admin());
create policy "Published videos are public"
  on public.videos for select
  using (status = 'published' or public.is_admin());
create policy "Admins insert videos"
  on public.videos for insert
  with check (public.is_admin());
create policy "Admins update videos"
  on public.videos for update
  using (public.is_admin())
  with check (public.is_admin());
create policy "Admins delete videos"
  on public.videos for delete
  using (public.is_admin());

create policy "Users manage own favorites"
  on public.favorites for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);
create policy "Users manage own watch progress"
  on public.watch_progress for all
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

-- Private bucket: issue short-lived signed playback URLs only after authorization.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'video-assets',
  'video-assets',
  false,
  5368709120,
  array['video/mp4', 'video/webm', 'video/quicktime', 'image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do nothing;

create policy "Admins upload video assets"
  on storage.objects for insert
  with check (bucket_id = 'video-assets' and public.is_admin());
create policy "Admins update video assets"
  on storage.objects for update
  using (bucket_id = 'video-assets' and public.is_admin())
  with check (bucket_id = 'video-assets' and public.is_admin());
create policy "Admins delete video assets"
  on storage.objects for delete
  using (bucket_id = 'video-assets' and public.is_admin());
create policy "Admins read video assets"
  on storage.objects for select
  using (bucket_id = 'video-assets' and public.is_admin());
create policy "Viewers read published video assets"
  on storage.objects for select
  using (
    bucket_id = 'video-assets'
    and exists (
      select 1 from public.videos v
      where v.status = 'published'
        and (v.video_path = name or v.poster_path = name)
    )
  );
