-- Profil mit persönlichem Code: Name, Tier, Rekord und fertige Inseln, auf jedem Gerät dasselbe.
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 16),
  look text not null default '' check (char_length(look) <= 40),
  best integer not null default 0 check (best between 0 and 10000),
  changed timestamptz not null default now()
);

create table public.islands (
  owner uuid not null references auth.users (id) on delete cascade,
  date bigint not null,
  data jsonb not null check (pg_column_size(data) < 60000),
  primary key (owner, date)
);

alter table public.profiles enable row level security;
alter table public.islands enable row level security;
revoke all on public.profiles, public.islands from anon, authenticated;
grant select, insert, update on public.profiles, public.islands to authenticated;

create policy "Eigenes Profil lesen" on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy "Eigenes Profil anlegen" on public.profiles for insert to authenticated with check ((select auth.uid()) = id);
create policy "Eigenes Profil ändern" on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

create policy "Eigene Inseln lesen" on public.islands for select to authenticated using ((select auth.uid()) = owner);
create policy "Eigene Inseln anlegen" on public.islands for insert to authenticated with check ((select auth.uid()) = owner);
create policy "Eigene Inseln ändern" on public.islands for update to authenticated using ((select auth.uid()) = owner) with check ((select auth.uid()) = owner);
