-- Jede Person wählt ein Tier als Zeichen. Ältere Räume haben noch keine Auswahl.
alter table public.rooms add column looks text[] not null default '{}';

-- Neue Fassungen mit zusätzlichem Wert; ohne ihn verhalten sie sich wie bisher.
drop function public.save_room(text, integer, text, text[], uuid[], jsonb, jsonb, jsonb);
drop function public.open_room(text, text, uuid);

create function public.save_room(
  p_code text, p_expected integer, p_status text, p_names text[], p_members uuid[], p_game jsonb, p_bag jsonb, p_deck jsonb, p_looks text[] default null
) returns boolean language plpgsql security invoker set search_path = '' as $$
begin
  update public.rooms
     set version = p_expected + 1, status = p_status, names = p_names, members = p_members, game = p_game,
         looks = coalesce(p_looks, looks), changed = now()
   where code = p_code and version = p_expected;
  if not found then return false; end if;
  if p_game is not null then
    insert into public.room_secrets (code, bag, deck) values (p_code, p_bag, p_deck)
    on conflict (code) do update set bag = excluded.bag, deck = excluded.deck;
  end if;
  return true;
end $$;

create function public.open_room(p_code text, p_name text, p_host uuid, p_look text default null) returns boolean
language plpgsql security invoker set search_path = '' as $$
begin
  delete from public.rooms where changed < now() - interval '30 days';
  insert into public.rooms (code, names, members, host, looks)
  values (p_code, array[p_name], array[p_host], p_host, case when p_look is null then '{}' else array[p_look] end)
  on conflict (code) do nothing;
  return found;
end $$;

revoke execute on function public.save_room, public.open_room from public, anon, authenticated;
grant execute on function public.save_room, public.open_room to service_role;
