create table public.profiles (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique,
  display_name text,
  email text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create table public.trips (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null,
  name text not null,
  destination text not null,
  start_date date,
  end_date date,
  description text,
  invite_code text not null unique default substr(md5(gen_random_uuid()::text),1,10),
  selected_accommodation_id uuid,
  created_at timestamptz not null default now()
);
create table public.trip_members (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  user_id uuid not null,
  display_name text,
  role text not null default 'member',
  created_at timestamptz not null default now(),
  unique (trip_id, user_id)
);
create index on public.trip_members (user_id, trip_id);
create table public.accommodations (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  created_by uuid not null,
  name text not null,
  location text,
  nightly_cost numeric(10,2),
  total_cost numeric(10,2) not null default 0,
  description text,
  image_url text,
  created_at timestamptz not null default now()
);
create index on public.accommodations (trip_id);
alter table public.trips add constraint trips_selected_fk foreign key (selected_accommodation_id) references public.accommodations(id) on delete set null;
create table public.votes (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  accommodation_id uuid not null references public.accommodations(id) on delete cascade,
  user_id uuid not null,
  created_at timestamptz not null default now(),
  unique (trip_id, user_id)
);
create index on public.votes (accommodation_id);
create table public.itinerary_items (
  id uuid primary key default gen_random_uuid(),
  trip_id uuid not null references public.trips(id) on delete cascade,
  created_by uuid not null,
  date date not null,
  time time,
  activity_name text not null,
  description text,
  created_at timestamptz not null default now()
);
create index on public.itinerary_items (trip_id, date, time);

create or replace function public.user_trip_ids() returns setof uuid
language sql stable security definer set search_path = public as $$
  select trip_id from public.trip_members where user_id = auth.uid()
$$;
revoke execute on function public.user_trip_ids() from public, anon;
grant execute on function public.user_trip_ids() to authenticated, service_role;

-- owner auto-joins
create or replace function public.add_owner_member() returns trigger
language plpgsql security definer set search_path = public as $$
begin
  insert into public.trip_members (trip_id, user_id, display_name, role)
  values (new.id, new.owner_id, (select display_name from public.profiles where user_id = new.owner_id), 'organizer')
  on conflict do nothing;
  return new;
end $$;
create trigger trips_add_owner after insert on public.trips for each row execute function public.add_owner_member();

create or replace function public.trip_preview(_code text) returns table(id uuid, name text, destination text, start_date date, end_date date)
language sql stable security definer set search_path = public as $$
  select id, name, destination, start_date, end_date from public.trips where invite_code = _code
$$;
revoke execute on function public.trip_preview(text) from public, anon;
grant execute on function public.trip_preview(text) to authenticated;

create or replace function public.join_trip(_code text, _name text) returns uuid
language plpgsql security definer set search_path = public as $$
declare t uuid;
begin
  if auth.uid() is null then raise exception 'Not signed in'; end if;
  select id into t from public.trips where invite_code = _code;
  if t is null then raise exception 'Invite not found'; end if;
  insert into public.trip_members (trip_id, user_id, display_name) values (t, auth.uid(), _name)
  on conflict (trip_id, user_id) do nothing;
  return t;
end $$;
revoke execute on function public.join_trip(text, text) from public, anon;
grant execute on function public.join_trip(text, text) to authenticated;

grant select, insert, update, delete on public.profiles, public.trips, public.trip_members, public.accommodations, public.votes, public.itinerary_items to authenticated;
grant all on public.profiles, public.trips, public.trip_members, public.accommodations, public.votes, public.itinerary_items to service_role;
alter table public.profiles enable row level security;
alter table public.trips enable row level security;
alter table public.trip_members enable row level security;
alter table public.accommodations enable row level security;
alter table public.votes enable row level security;
alter table public.itinerary_items enable row level security;

create policy "own profile read" on public.profiles for select to authenticated using ((select auth.uid()) = user_id);
create policy "own profile insert" on public.profiles for insert to authenticated with check ((select auth.uid()) = user_id);
create policy "own profile update" on public.profiles for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);

create policy "members read trips" on public.trips for select to authenticated using (id in (select public.user_trip_ids()) or owner_id = (select auth.uid()));
create policy "create trips" on public.trips for insert to authenticated with check (owner_id = (select auth.uid()));
create policy "owner updates trips" on public.trips for update to authenticated using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy "owner deletes trips" on public.trips for delete to authenticated using (owner_id = (select auth.uid()));

create policy "members read members" on public.trip_members for select to authenticated using (trip_id in (select public.user_trip_ids()));
create policy "update own membership" on public.trip_members for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
create policy "leave or owner removes" on public.trip_members for delete to authenticated using (user_id = (select auth.uid()) or trip_id in (select id from public.trips where owner_id = (select auth.uid())));

create policy "members read acc" on public.accommodations for select to authenticated using (trip_id in (select public.user_trip_ids()));
create policy "members add acc" on public.accommodations for insert to authenticated with check (trip_id in (select public.user_trip_ids()) and created_by = (select auth.uid()));
create policy "members edit acc" on public.accommodations for update to authenticated using (trip_id in (select public.user_trip_ids())) with check (trip_id in (select public.user_trip_ids()));
create policy "members delete acc" on public.accommodations for delete to authenticated using (trip_id in (select public.user_trip_ids()));

create policy "members read votes" on public.votes for select to authenticated using (trip_id in (select public.user_trip_ids()));
create policy "vote own" on public.votes for insert to authenticated with check (user_id = (select auth.uid()) and trip_id in (select public.user_trip_ids()));
create policy "change own vote" on public.votes for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()) and trip_id in (select public.user_trip_ids()));
create policy "remove own vote" on public.votes for delete to authenticated using (user_id = (select auth.uid()));

create policy "members read itin" on public.itinerary_items for select to authenticated using (trip_id in (select public.user_trip_ids()));
create policy "members add itin" on public.itinerary_items for insert to authenticated with check (trip_id in (select public.user_trip_ids()) and created_by = (select auth.uid()));
create policy "members edit itin" on public.itinerary_items for update to authenticated using (trip_id in (select public.user_trip_ids())) with check (trip_id in (select public.user_trip_ids()));
create policy "members delete itin" on public.itinerary_items for delete to authenticated using (trip_id in (select public.user_trip_ids()));