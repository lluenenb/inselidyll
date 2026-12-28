-- Online-Räume. Geschrieben wird nur durch die Edge Function "game"; Mitspielende dürfen ihren Raum lesen.
create table public.rooms (
  code text primary key check (code ~ '^[A-Z0-9]{6}$'),
  version integer not null default 1,
  status text not null default 'lobby' check (status in ('lobby', 'playing', 'over')),
  names text[] not null,
  members uuid[] not null,
  host uuid not null,
  game jsonb,
  changed timestamptz not null default now(),
  created timestamptz not null default now(),
  check (cardinality(members) between 1 and 5 and cardinality(names) = cardinality(members))
);
create index rooms_host_created_idx on public.rooms (host, created);
create index rooms_changed_idx on public.rooms (changed);

-- Beutel und Kartenstapel bleiben getrennt, damit sie niemand im Browser sehen kann.
create table public.room_secrets (
  code text primary key references public.rooms (code) on delete cascade,
  bag jsonb not null,
  deck jsonb not null
);

alter table public.rooms enable row level security;
alter table public.room_secrets enable row level security;
revoke all on public.rooms, public.room_secrets from anon, authenticated;
grant select on public.rooms to authenticated;
grant select, insert, update, delete on public.rooms, public.room_secrets to service_role;

create policy "Mitspielende lesen ihren Raum" on public.rooms for select
  to authenticated using ((select auth.uid()) = any (members));

-- Speichert Raum und Geheimnisse gemeinsam, aber nur, wenn niemand schneller war.
create function public.save_room(
  p_code text, p_expected integer, p_status text, p_names text[], p_members uuid[], p_game jsonb, p_bag jsonb, p_deck jsonb
) returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  update public.rooms
     set version = p_expected + 1, status = p_status, names = p_names, members = p_members, game = p_game, changed = now()
   where code = p_code and version = p_expected;
  if not found then return false; end if;
  if p_game is not null then
    insert into public.room_secrets (code, bag, deck) values (p_code, p_bag, p_deck)
    on conflict (code) do update set bag = excluded.bag, deck = excluded.deck;
  end if;
  return true;
end $$;

-- Eröffnet einen Raum und räumt dabei Räume weg, die seit 30 Tagen ruhen.
create function public.open_room(p_code text, p_name text, p_host uuid) returns boolean
language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.rooms where changed < now() - interval '30 days';
  insert into public.rooms (code, names, members, host) values (p_code, array[p_name], array[p_host], p_host)
  on conflict (code) do nothing;
  return found;
end $$;

revoke execute on function public.save_room, public.open_room from public, anon, authenticated;
grant execute on function public.save_room, public.open_room to service_role;

alter publication supabase_realtime add table public.rooms;
