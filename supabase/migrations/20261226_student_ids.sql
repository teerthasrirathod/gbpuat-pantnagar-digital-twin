-- A student says once: ID number, joining year, woman or man, and hostel, with a photo of the ID card. The card is private: only the student and
-- the people who run the app can open it, and it is deleted when it has been looked at. Hostel groups then hold women or men only.
alter table public.spaces add column sex text not null default '' check (sex in ('', 'f', 'm'));
insert into public.spaces (key, kind, name, gate) values ('hostel:mandakini-3', 'hostel', 'Mandakini Bhawan III', true) on conflict (key) do nothing;
update public.spaces set sex = case when key = 'hostel:acharya' then '' when gate then 'f' else 'm' end where kind = 'hostel';

create table public.student_ids (
  person uuid primary key references public.profiles(id) on delete cascade,
  num text not null check (num ~ '^[0-9]{4,7}$'), joined integer not null check (joined between 2015 and 2035), sex text not null check (sex in ('f', 'm')), lateral_entry boolean not null default false,
  space uuid references public.spaces(id) on delete set null, card text not null default '', state text not null default 'waiting' check (state in ('waiting', 'ok', 'no')), why text not null default '' check (char_length(why) <= 120),
  created_at timestamptz not null default now(), decided_at timestamptz);
create index student_ids_num on public.student_ids (num); create index student_ids_space on public.student_ids (space); create index student_ids_state on public.student_ids (state, created_at);
alter table public.student_ids enable row level security;   -- no policy: only the functions below read and write it
revoke all on public.student_ids from anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('cards', 'cards', false, 3000000, array['image/jpeg']);
create policy "give own card" on storage.objects for insert to authenticated with check (bucket_id = 'cards' and (storage.foldername(name))[1] = (select auth.uid())::text and private.may_post());
create policy "open own card or as admin" on storage.objects for select to authenticated using (bucket_id = 'cards' and ((storage.foldername(name))[1] = (select auth.uid())::text or private.is_admin()));
create policy "delete own card or as admin" on storage.objects for delete to authenticated using (bucket_id = 'cards' and ((storage.foldername(name))[1] = (select auth.uid())::text or private.is_admin()));

-- Puts a person into one hostel, and out of the others.
create function private.into_hostel(who uuid, h uuid) returns void language sql security definer set search_path = '' as $$
  delete from public.space_asks a using public.spaces x where x.id = a.space and x.kind = 'hostel' and a.person = who;
  delete from public.space_members m using public.spaces x where x.id = m.space and x.kind = 'hostel' and m.person = who and m.space <> h;
  insert into public.space_members (space, person) values (h, who) on conflict do nothing;
$$;
create function private.fits_hostel(h uuid, s text) returns boolean language sql stable security definer set search_path = '' as $$ select exists (select 1 from public.spaces where id = h and kind = 'hostel' and sex in ('', s)) $$;

create function public.id_save(num text, joined integer, sex text, lateral_entry boolean, hostel uuid, card text) returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); was public.student_ids; same boolean; st text;
begin
  if not private.may_post() or not exists (select 1 from public.profiles where id = me and role = 'student') then raise exception 'students only' using errcode = 'P0001'; end if;
  if not private.fits_hostel(hostel, id_save.sex) then raise exception 'not valid' using errcode = '22023'; end if;
  select * into was from public.student_ids i where i.person = me;
  same := was.person is not null and was.num = id_save.num and was.joined = id_save.joined and was.sex = id_save.sex and was.state <> 'no';
  if coalesce(card, '') = '' then if not same then raise exception 'card missing' using errcode = 'P0001'; end if;
  elsif card !~ ('^' || me || '/[0-9a-z]{1,40}\.jpg$') then raise exception 'not valid' using errcode = '22023'; end if;
  st := case when same and coalesce(card, '') = '' then was.state else 'waiting' end;
  if st = 'waiting' and not exists (select 1 from public.student_ids i where i.state = 'waiting' and i.person <> me) and exists (select 1 from public.push_subs s join public.profiles p on p.id = s.person where p.admin) then perform private.push_out('card', 'x', 0); end if;
  insert into public.student_ids as i (person, num, joined, sex, lateral_entry, space, card, state) values (me, id_save.num, id_save.joined, id_save.sex, coalesce(id_save.lateral_entry, false), hostel, coalesce(card, ''), st)
    on conflict (person) do update set num = excluded.num, joined = excluded.joined, sex = excluded.sex, lateral_entry = excluded.lateral_entry, space = excluded.space, card = case when excluded.card = '' then i.card else excluded.card end, state = excluded.state, why = '', created_at = now();
  -- A men's hostel opens at once; a women's hostel opens when the card is checked or somebody who lives there lets the person in.
  if st = 'ok' or not (select gate from public.spaces where id = hostel) then perform private.into_hostel(me, hostel);
  elsif not private.in_space(hostel) then
    delete from public.space_asks a using public.spaces x where x.id = a.space and x.kind = 'hostel' and a.person = me;
    delete from public.space_members m using public.spaces x where x.id = m.space and x.kind = 'hostel' and m.person = me;
    insert into public.space_asks (space, person) values (hostel, me) on conflict do nothing;
  end if;
  return st;
end $$;
create function public.id_mine() returns table (num text, joined integer, sex text, lateral_entry boolean, hostel uuid, hostel_name text, state text, why text, inside boolean) language sql stable security definer set search_path = '' as $$
  select i.num, i.joined, i.sex, i.lateral_entry, i.space, coalesce(s.name, ''), i.state, i.why, private.in_space(i.space) from public.student_ids i left join public.spaces s on s.id = i.space where i.person = (select auth.uid())
$$;
create function public.id_list() returns table (person uuid, name text, line text, num text, joined integer, sex text, lateral_entry boolean, hostel_name text, card text, twin boolean, created_at timestamptz) language sql stable security definer set search_path = '' as $$
  select p.id, p.name, private.line(p), i.num, i.joined, i.sex, i.lateral_entry, coalesce(s.name, ''), i.card, exists (select 1 from public.student_ids o where o.num = i.num and o.person <> i.person), i.created_at
  from public.student_ids i join public.profiles p on p.id = i.person left join public.spaces s on s.id = i.space where i.state = 'waiting' and private.is_admin() order by i.sex, i.created_at limit 100
$$;
create function public.id_counts() returns table (joined integer, sex text, hostel_name text, n bigint, checked bigint) language sql stable security definer set search_path = '' as $$
  select i.joined, i.sex, coalesce(s.name, ''), count(*), count(*) filter (where i.state = 'ok') from public.student_ids i left join public.spaces s on s.id = i.space where private.is_admin() and i.state <> 'no' group by 1, 2, 3 order by 1 desc, 2, 3
$$;
-- Gives back the address of the card, so that the file can be deleted at once.
create function public.id_decide(who uuid, yes boolean, reason text) returns text language plpgsql security definer set search_path = '' as $$
declare i public.student_ids;
begin
  if not private.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into i from public.student_ids x where x.person = who for update; if i.person is null then return ''; end if;
  update public.student_ids x set state = case when yes then 'ok' else 'no' end, why = case when yes then '' else left(btrim(coalesce(reason, '')), 120) end, card = '', decided_at = now() where x.person = who;
  if yes and i.space is not null then perform private.into_hostel(who, i.space);
  elsif not yes then
    delete from public.space_members m using public.spaces x where x.id = m.space and x.kind = 'hostel' and m.person = who;
    delete from public.space_asks a using public.spaces x where x.id = a.space and x.kind = 'hostel' and a.person = who;
  end if;
  if exists (select 1 from public.push_subs where person = who) then perform private.push_out('cardback', who::text, 0); end if;
  return i.card;
end $$;

-- Hostels now need the student ID first, and fit women or men.
create or replace function public.join_group(s uuid) returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); x public.spaces; i public.student_ids;
begin
  select * into x from public.spaces where id = s;
  if not private.may_post() or x.id is null or not private.stays(x.kind) then raise exception 'not allowed' using errcode = '42501'; end if;
  if exists (select 1 from public.space_members where space = s and person = me) then return 'in'; end if;
  if x.kind = 'hostel' then
    if not exists (select 1 from public.profiles where id = me and role = 'student') then raise exception 'students only' using errcode = 'P0001'; end if;
    select * into i from public.student_ids where person = me;
    if i.person is null or i.state = 'no' then raise exception 'id first' using errcode = 'P0001'; end if;
    if not private.fits_hostel(s, i.sex) then raise exception 'not allowed' using errcode = '42501'; end if;
    perform public.id_save(i.num, i.joined, i.sex, i.lateral_entry, s, '');
    return case when exists (select 1 from public.space_members where space = s and person = me) then 'in' else 'asked' end;
  end if;
  if x.gate then
    if (select count(*) from public.space_asks where person = me) >= 10 then raise exception 'too many asks' using errcode = 'P0001'; end if;
    insert into public.space_asks (space, person) values (s, me) on conflict do nothing; return 'asked';
  end if;
  insert into public.space_members (space, person) values (s, me) on conflict do nothing; return 'in';
end $$;

drop function public.open_groups();
create function public.open_groups() returns table (id uuid, key text, kind text, name text, purpose text, about text, people bigint, joined boolean, asked boolean, mine boolean, gate boolean, by_name text, sex text)
language sql stable security definer set search_path = '' as $$
  select s.id, case when s.key like 'made:%' then '' else s.key end, s.kind, s.name, s.purpose, s.about, (select count(*) from public.space_members m where m.space = s.id),
    exists (select 1 from public.space_members m where m.space = s.id and m.person = (select auth.uid())), exists (select 1 from public.space_asks a where a.space = s.id and a.person = (select auth.uid())),
    coalesce(s.owner = (select auth.uid()), false), s.gate, coalesce(p.name, ''), s.sex
  from public.spaces s left join public.profiles p on p.id = s.owner left join public.student_ids i on i.person = (select auth.uid())
  where private.stays(s.kind) and private.may_post() and (s.sex = '' or i.sex is null or s.sex = i.sex) order by 7 desc, s.created_at desc limit 500
$$;

-- Notifications: to the people who run the app when the first card waits, and to the student when it has been looked at.
alter function public.push_job(text, text, integer) set schema private; alter function private.push_job(text, text, integer) rename to push_job_before_cards;
create function public.push_job(what text, row_id text, page integer) returns jsonb language sql stable security definer set search_path = '' as $$
  select case what
    when 'card' then (select jsonb_build_object('title', 'Student IDs are waiting', 'body', 'Look at them, so that hostel groups open.', 'url', '#ids', 'tag', 'ids',
      'to', (select coalesce(jsonb_agg(jsonb_build_object('e', s.endpoint, 'k', s.p256dh, 'a', s.auth)), '[]') from public.push_subs s join public.profiles a on a.id = s.person where a.admin)))
    when 'cardback' then (select jsonb_build_object('title', case when i.state = 'ok' then 'Your hostel group is open' else 'Your student ID needs another look' end, 'body', case when i.state = 'ok' then coalesce(h.name, 'Tap to see it') else coalesce(nullif(i.why, ''), 'Tap to send it again') end, 'url', case when i.state = 'ok' then '#groups' else '#id' end, 'tag', 'myid',
      'to', (select coalesce(jsonb_agg(jsonb_build_object('e', s.endpoint, 'k', s.p256dh, 'a', s.auth)), '[]') from public.push_subs s where s.person = i.person)) from public.student_ids i left join public.spaces h on h.id = i.space where i.person::text = row_id)
    else private.push_job_before_cards(what, row_id, page) end
$$;
revoke all on function public.push_job(text, text, integer), private.push_job_before_cards(text, text, integer) from public, anon, authenticated; grant execute on function public.push_job(text, text, integer) to service_role;

revoke all on function private.into_hostel(uuid, uuid), private.fits_hostel(uuid, text) from public, anon, authenticated;
revoke all on function public.id_save(text, integer, text, boolean, uuid, text), public.id_mine(), public.id_list(), public.id_counts(), public.id_decide(uuid, boolean, text), public.open_groups() from public, anon;
grant execute on function public.id_save(text, integer, text, boolean, uuid, text), public.id_mine(), public.id_list(), public.id_counts(), public.id_decide(uuid, boolean, text), public.open_groups() to authenticated;
