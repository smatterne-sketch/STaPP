-- STaPP database schema. Run once in Supabase > SQL Editor.

-- Profiles (one per kid), created automatically when an auth user is added.
create table public.profiles (
  id uuid primary key references auth.users on delete cascade,
  display_name text not null,
  avatar text not null default '🛴',
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, display_name)
  values (
    new.id,
    coalesce(new.raw_user_meta_data->>'display_name', initcap(split_part(new.email, '@', 1)))
  );
  return new;
end;
$$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

-- Rides
create table public.rides (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles on delete cascade,
  sport text not null check (sport in ('step', 'skate')),
  started_at timestamptz not null,
  ended_at timestamptz not null,
  distance_m integer not null check (distance_m >= 0),
  duration_s integer not null check (duration_s >= 0),
  max_speed_kmh numeric(5,1) not null check (max_speed_kmh between 0 and 80),
  avg_speed_kmh numeric(5,1) not null check (avg_speed_kmh between 0 and 80),
  flagged boolean not null default false, -- suspiciously fast: excluded from leaderboard
  created_at timestamptz not null default now()
);
create index rides_started_at_idx on public.rides (started_at desc);

-- Feed posts (photo/video, optionally linked to a ride)
create table public.posts (
  id bigint generated always as identity primary key,
  user_id uuid not null references public.profiles on delete cascade,
  ride_id bigint references public.rides on delete set null,
  media_path text not null,
  media_type text not null check (media_type in ('image', 'video')),
  caption text check (char_length(caption) <= 200),
  created_at timestamptz not null default now()
);

create table public.likes (
  post_id bigint references public.posts on delete cascade,
  user_id uuid references public.profiles on delete cascade default auth.uid(),
  primary key (post_id, user_id)
);

-- Row level security: the family can read everything, only write their own stuff.
alter table public.profiles enable row level security;
alter table public.rides enable row level security;
alter table public.posts enable row level security;
alter table public.likes enable row level security;

create policy "family reads profiles" on public.profiles for select to authenticated using (true);
create policy "own profile update" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

create policy "family reads rides" on public.rides for select to authenticated using (true);
create policy "own rides insert" on public.rides for insert to authenticated with check (user_id = auth.uid());
create policy "own rides delete" on public.rides for delete to authenticated using (user_id = auth.uid());

create policy "family reads posts" on public.posts for select to authenticated using (true);
create policy "own posts insert" on public.posts for insert to authenticated with check (user_id = auth.uid());
create policy "own posts delete" on public.posts for delete to authenticated using (user_id = auth.uid());

create policy "family reads likes" on public.likes for select to authenticated using (true);
create policy "own likes insert" on public.likes for insert to authenticated with check (user_id = auth.uid());
create policy "own likes delete" on public.likes for delete to authenticated using (user_id = auth.uid());

-- Leaderboard for one day (Belgian time). avg only counts for rides >= 500 m.
create or replace function public.leaderboard(day date default (now() at time zone 'Europe/Brussels')::date)
returns table (
  user_id uuid,
  display_name text,
  avatar text,
  top_speed_kmh numeric,
  best_avg_kmh numeric,
  total_distance_m bigint,
  rides bigint
)
language sql stable security invoker as $$
  select p.id, p.display_name, p.avatar,
         max(r.max_speed_kmh),
         max(r.avg_speed_kmh) filter (where r.distance_m >= 500),
         sum(r.distance_m)::bigint,
         count(*)
  from public.rides r
  join public.profiles p on p.id = r.user_id
  where not r.flagged
    and (r.started_at at time zone 'Europe/Brussels')::date = day
  group by p.id, p.display_name, p.avatar
$$;

-- Storage bucket for photos/videos (private: only logged-in family members).
insert into storage.buckets (id, name, public, file_size_limit)
values ('media', 'media', false, 52428800)
on conflict (id) do nothing;

create policy "family reads media" on storage.objects for select to authenticated
  using (bucket_id = 'media');
create policy "own media upload" on storage.objects for insert to authenticated
  with check (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);
create policy "own media delete" on storage.objects for delete to authenticated
  using (bucket_id = 'media' and (storage.foldername(name))[1] = auth.uid()::text);

-- Live updates for the leaderboard and feed
alter publication supabase_realtime add table public.rides, public.posts;
