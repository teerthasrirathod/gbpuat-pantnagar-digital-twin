-- Shops on campus: what each one sells, its number, and how many students reach it through the app. The team writes them down after
-- the owner has said yes. Students' names never leave these tables: a shop is only shown counts.
create function private.clean_menu(m jsonb) returns jsonb language sql immutable set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('g', left(btrim(coalesce(x.v ->> 'g', '')), 30), 'n', left(btrim(x.v ->> 'n'), 60), 'p', case when jsonb_typeof(x.v -> 'p') = 'number' and (x.v ->> 'p')::numeric between 0 and 100000 then x.v -> 'p' end) order by x.i), '[]'::jsonb)
  from (select v, i from jsonb_array_elements(case when jsonb_typeof(m) = 'array' then m else '[]'::jsonb end) with ordinality t(v, i) limit 400) x where btrim(coalesce(x.v ->> 'n', '')) <> '' $$;
create table public.shops (
  id bigint generated always as identity primary key, name text not null check (char_length(btrim(name)) between 2 and 60),
  kind text not null check (kind in ('food', 'stationery', 'grocery', 'print', 'repair', 'medical', 'clothes', 'other')), place text not null default '' check (char_length(place) <= 60),
  lat double precision check (lat between 28.9 and 29.2), lng double precision check (lng between 79.3 and 79.7), phone text not null default '' check (phone = '' or phone ~ '^(0[0-9]{10}|[6-9][0-9]{9})$'), whatsapp boolean not null default false,
  hours text not null default '' check (char_length(hours) <= 60), note text not null default '' check (char_length(note) <= 160), photo text not null default '' check (photo ~ '^([0-9a-f-]{36}/[0-9a-z-]{1,60}\.jpg)?$'),
  menu jsonb not null default '[]', agreed boolean not null default false, live boolean not null default false check (not live or agreed),
  added_by uuid references public.profiles(id) on delete set null, created_at timestamptz not null default now(), updated_at timestamptz not null default now());
create index shops_added_by on public.shops (added_by);
create table public.shop_taps (
  id uuid primary key, shop bigint not null references public.shops(id) on delete cascade, person uuid references public.profiles(id) on delete set null, how text not null check (how in ('open', 'order', 'call')),
  items jsonb not null default '[]', total numeric not null default 0, spent numeric check (spent between 0 and 50000), answered boolean not null default false, team boolean not null default false, created_at timestamptz not null default now());
create unique index shop_taps_open_once on public.shop_taps (shop, person, ((created_at at time zone 'Asia/Kolkata')::date)) where how = 'open';
create index shop_taps_shop on public.shop_taps (shop, created_at); create index shop_taps_person on public.shop_taps (person, created_at);
alter table public.shops enable row level security; alter table public.shop_taps enable row level security;
revoke all on public.shops, public.shop_taps from anon, authenticated;   -- functions only

-- The 3D map is open to everybody, so it gets everything but the phone number. The team also sees shops that are not shown yet.
create function public.shops_list() returns table (id bigint, name text, kind text, place text, lat double precision, lng double precision, phone text, whatsapp boolean, hours text, note text, photo text, menu jsonb, agreed boolean, live boolean, updated_at timestamptz)
language sql stable security definer set search_path = '' as $$
  select s.id, s.name, s.kind, s.place, s.lat, s.lng, case when private.may_post() then s.phone else '' end, s.whatsapp and s.phone <> '', s.hours, s.note, s.photo, s.menu, s.agreed, s.live, s.updated_at from public.shops s where s.live or private.can('posts') order by s.place, s.name limit 500 $$;
create function public.shop_save(shop bigint, v jsonb) returns bigint language plpgsql security definer set search_path = '' as $$
declare r bigint; pic text := coalesce(v ->> 'photo', '');
begin
  if not private.can('posts') then raise exception 'not allowed' using errcode = '42501'; end if;
  if pic <> '' and pic not like (select auth.uid())::text || '/%' and not exists (select 1 from public.shops s where s.id = shop and s.photo = pic) then raise exception 'not valid' using errcode = '22023'; end if;
  if shop is null then
    insert into public.shops (name, kind, added_by) values (btrim(v ->> 'name'), v ->> 'kind', (select auth.uid())) returning id into r;
  else select s.id into r from public.shops s where s.id = shop for update; if r is null then raise exception 'not found' using errcode = 'P0002'; end if; end if;
  update public.shops s set name = btrim(v ->> 'name'), kind = v ->> 'kind', place = btrim(coalesce(v ->> 'place', '')), lat = (v ->> 'lat')::float8, lng = (v ->> 'lng')::float8, phone = coalesce(v ->> 'phone', ''), whatsapp = coalesce((v ->> 'whatsapp')::boolean, false),
    hours = btrim(coalesce(v ->> 'hours', '')), note = btrim(coalesce(v ->> 'note', '')), photo = pic, menu = private.clean_menu(v -> 'menu'), agreed = coalesce((v ->> 'agreed')::boolean, false), live = coalesce((v ->> 'live')::boolean, false), updated_at = now() where s.id = r;
  perform private.note(case when shop is null then 'added the shop' else 'changed the shop' end, v ->> 'name');
  return r;
end $$;
create function public.shop_drop(shop bigint) returns text language plpgsql security definer set search_path = '' as $$
declare n text; f text;
begin
  if not private.can('posts') then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.shops s where s.id = shop returning s.name, s.photo into n, f; if n is not null then perform private.note('removed the shop', n); end if; return coalesce(f, '');
end $$;

-- A page opened (once a day for each person), an order made in the app, or a tap on Call. The app does not send the order: the student calls and passes it on. What the list is worth comes from the shop's own prices.
create function public.shop_tap(n uuid, shop bigint, how text, items jsonb) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); l jsonb; t numeric;
begin
  if not private.may_post() then raise exception 'not allowed' using errcode = '42501'; end if;
  if not exists (select 1 from public.shops s where s.id = shop and s.live) or how not in ('open', 'order', 'call') then return; end if;
  if (select count(*) from public.shop_taps x where x.person = me and x.created_at > now() - interval '1 day') >= 300 then return; end if;
  if how = 'open' then insert into public.shop_taps (id, shop, person, how, team) values (n, shop, me, 'open', private.is_admin()) on conflict do nothing; return; end if;
  select coalesce(jsonb_agg(jsonb_build_object('n', x.n, 'q', x.q)), '[]'::jsonb), coalesce(sum(x.q * m.p), 0) into l, t
    from (select left(v ->> 'n', 60) as n, max(least(greatest(case when jsonb_typeof(v -> 'q') = 'number' then (v ->> 'q')::numeric else 1 end, 1), 99)) as q from jsonb_array_elements(case when jsonb_typeof(items) = 'array' then items else '[]'::jsonb end) e(v) group by 1 limit 60) x
    join lateral (select (y ->> 'p')::numeric as p from public.shops s, jsonb_array_elements(s.menu) y where s.id = shop and y ->> 'n' = x.n limit 1) m on true;
  if how = 'order' then
    if l = '[]'::jsonb then return; end if;
    -- The same order, changed before it was passed on, keeps its number.
    update public.shop_taps x set items = l, total = t where x.id = n and x.person = me and x.how = 'order' and not x.answered; if found then return; end if;
  else
    -- Calling again within a quarter of an hour (the line was busy) is the same call. What a call is worth is counted with its order.
    if exists (select 1 from public.shop_taps x where x.shop = shop_tap.shop and x.person = me and x.how = 'call' and x.created_at > now() - interval '15 minutes') then return; end if; l := '[]'; t := 0;
  end if;
  insert into public.shop_taps (id, shop, person, how, items, total, team) values (n, shop, me, how, l, t, private.is_admin()) on conflict do nothing;
end $$;
-- "Did you buy?" is asked once, later. Nothing is guessed: money is counted only when the student says so.
create function public.shop_bought(shop bigint, amount numeric) returns void language plpgsql security definer set search_path = '' as $$
begin
  update public.shop_taps x set answered = true, spent = case when amount > 0 then least(amount, 50000) else 0 end
  where x.id = (select y.id from public.shop_taps y where y.shop = shop_bought.shop and y.person = (select auth.uid()) and y.how <> 'open' and not y.answered and y.created_at > now() - interval '7 days' order by y.how = 'order' desc, y.created_at desc limit 1);
end $$;

-- The numbers, for the team. Taps by the team itself are left out.
create function public.shop_numbers(days integer) returns table (id bigint, name text, kind text, place text, live boolean, seen bigint, orders bigint, calls bigint, callers bigint, listed numeric, buys bigint, spent numeric) language sql stable security definer set search_path = '' as $$
  select s.id, s.name, s.kind, s.place, s.live, count(distinct t.person) filter (where t.how = 'open'), count(*) filter (where t.how = 'order'), count(*) filter (where t.how = 'call'), count(distinct t.person) filter (where t.how <> 'open'),
    coalesce(sum(t.total), 0), count(*) filter (where t.spent > 0), coalesce(sum(t.spent), 0)
  from public.shops s left join public.shop_taps t on t.shop = s.id and not t.team and (t.created_at at time zone 'Asia/Kolkata')::date > (now() at time zone 'Asia/Kolkata')::date - least(greatest(days, 1), 366)
  where private.is_admin() group by s.id order by count(*) filter (where t.how = 'order') desc, count(*) filter (where t.how = 'call') desc, s.name $$;
create function public.shop_days(shop bigint, days integer) returns table (d date, orders bigint, calls bigint) language sql stable security definer set search_path = '' as $$
  select g.d::date, count(t.id) filter (where t.how = 'order'), count(t.id) filter (where t.how = 'call')
  from generate_series((now() at time zone 'Asia/Kolkata')::date - (least(greatest(days, 1), 90) - 1), (now() at time zone 'Asia/Kolkata')::date, interval '1 day') g(d)
  left join public.shop_taps t on (t.created_at at time zone 'Asia/Kolkata')::date = g.d::date and not t.team and (shop_days.shop is null or t.shop = shop_days.shop) where private.is_admin() group by 1 order by 1 $$;
create function public.shop_wanted(shop bigint, days integer) returns table (name text, times numeric) language sql stable security definer set search_path = '' as $$
  select y ->> 'n', sum((y ->> 'q')::numeric) from public.shop_taps t, jsonb_array_elements(t.items) y
  where private.is_admin() and not t.team and (shop_wanted.shop is null or t.shop = shop_wanted.shop) and (t.created_at at time zone 'Asia/Kolkata')::date > (now() at time zone 'Asia/Kolkata')::date - least(greatest(days, 1), 366) group by 1 order by 2 desc, 1 limit 8 $$;

-- A student may delete the photo of the ID card at any time. If it was not checked yet, there is nothing left to check: the request is taken back.
create function public.id_uncard() returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); i public.student_ids;
begin
  select * into i from public.student_ids x where x.person = me for update; if i.person is null then return ''; end if;
  if i.state = 'waiting' then
    update public.student_ids x set state = 'no', card = '', why = 'You deleted the photo before it was checked.' where x.person = me;
    delete from public.space_members m using public.spaces x where x.id = m.space and x.kind = 'hostel' and m.person = me;
    delete from public.space_asks a using public.spaces x where x.id = a.space and x.kind = 'hostel' and a.person = me;
    return 'no';
  end if;
  update public.student_ids x set card = '' where x.person = me; return i.state;
end $$;

revoke all on function private.clean_menu(jsonb) from public, anon, authenticated;
revoke all on function public.shops_list(), public.shop_save(bigint, jsonb), public.shop_drop(bigint), public.shop_tap(uuid, bigint, text, jsonb), public.shop_bought(bigint, numeric), public.shop_numbers(integer), public.shop_days(bigint, integer), public.shop_wanted(bigint, integer), public.id_uncard() from public, anon;
grant execute on function public.shops_list() to anon, authenticated;
grant execute on function public.shop_save(bigint, jsonb), public.shop_drop(bigint), public.shop_tap(uuid, bigint, text, jsonb), public.shop_bought(bigint, numeric), public.shop_numbers(integer), public.shop_days(bigint, integer), public.shop_wanted(bigint, integer), public.id_uncard() to authenticated;
