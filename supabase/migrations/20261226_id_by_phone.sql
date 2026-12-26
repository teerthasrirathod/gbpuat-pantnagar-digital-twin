-- The student ID card is read on the student's own phone. No photo is sent, so nobody looks at one. Every hostel group opens only through here.
alter table public.student_ids add column card_read boolean not null default false, drop constraint student_ids_num_check, add constraint student_ids_num_check check (num ~ '^([0-9]{4,7})?$');
update public.spaces set gate = true where kind = 'hostel';
-- Says to the app that this way is open.
create function public.id_by_phone() returns boolean language sql immutable set search_path = '' as $$ select true $$;
-- `seen`: the phone found the number, the name and the university on the card. That is the phone's word, so it opens men's hostels only when nobody
-- else gave the same number, and never a women's hostel: there the woman who looks after it says yes, by name and number. A confirmed university address counts more than the phone.
create function public.id_claim(num text, joined integer, sex text, lateral_entry boolean, hostel uuid, seen boolean) returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); was public.student_ids; same boolean; mail boolean; twin boolean; st text;
begin
  if not private.may_post() or not exists (select 1 from public.profiles where id = me and role = 'student') then raise exception 'students only' using errcode = 'P0001'; end if;
  if coalesce(id_claim.num, '') = '' or not private.fits_hostel(hostel, id_claim.sex) then raise exception 'not valid' using errcode = '22023'; end if;
  select * into was from public.student_ids i where i.person = me;
  same := was.person is not null and was.num = id_claim.num and was.joined = id_claim.joined and was.sex = id_claim.sex;
  mail := exists (select 1 from auth.users u where u.id = me and u.email_confirmed_at is not null and lower(u.email) = id_claim.num || '@gbpuat.ac.in');
  twin := exists (select 1 from public.student_ids i where i.num = id_claim.num and i.person <> me);
  st := case when same and was.state = 'ok' and (id_claim.sex = 'm' or was.space = hostel) then 'ok' when id_claim.sex = 'm' and (mail or (coalesce(seen, false) and not twin)) then 'ok' else 'waiting' end;
  insert into public.student_ids as i (person, num, joined, sex, lateral_entry, space, card, state, card_read) values (me, id_claim.num, id_claim.joined, id_claim.sex, coalesce(id_claim.lateral_entry, false), hostel, '', st, coalesce(seen, false))
    on conflict (person) do update set num = excluded.num, joined = excluded.joined, sex = excluded.sex, lateral_entry = excluded.lateral_entry, space = excluded.space, card = '', state = excluded.state, why = '', card_read = excluded.card_read or (same and i.card_read), created_at = now();
  if st = 'ok' then perform private.into_hostel(me, hostel); return st; end if;
  if not (private.in_space(hostel) and same) then
    delete from public.space_asks a using public.spaces x where x.id = a.space and x.kind = 'hostel' and a.person = me;
    delete from public.space_members m using public.spaces x where x.id = m.space and x.kind = 'hostel' and m.person = me;
    insert into public.space_asks (space, person) values (hostel, me) on conflict do nothing;
  end if;
  if not exists (select 1 from public.student_ids i where i.state = 'waiting' and i.person <> me) then perform private.tell_admins(); end if;
  return st;
end $$;
drop function public.id_list();
create function public.id_list() returns table (person uuid, name text, line text, num text, joined integer, sex text, lateral_entry boolean, hostel_name text, card text, twin boolean, card_read boolean, created_at timestamptz) language sql stable security definer set search_path = '' as $$
  select p.id, p.name, private.line(p), i.num, i.joined, i.sex, i.lateral_entry, coalesce(s.name, ''), i.card, exists (select 1 from public.student_ids o where o.num = i.num and o.person <> i.person), i.card_read, i.created_at
  from public.student_ids i join public.profiles p on p.id = i.person left join public.spaces s on s.id = i.space where i.state = 'waiting' and private.may_check(i.space, i.sex) order by i.sex, i.created_at limit 100 $$;
-- A student may delete the ID details at any time. Once checked, the hostel group stays open without them; before that the request is taken back.
create function public.id_forget() returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); st text;
begin
  select i.state into st from public.student_ids i where i.person = me for update; if st is null then return ''; end if;
  if st = 'ok' then update public.student_ids i set num = '', card = '' where i.person = me; return 'ok'; end if;
  delete from public.space_asks a using public.spaces x where x.id = a.space and x.kind = 'hostel' and a.person = me;
  delete from public.space_members m using public.spaces x where x.id = m.space and x.kind = 'hostel' and m.person = me;
  delete from public.student_ids i where i.person = me; return '';
end $$;
-- No new photos of cards from now on.
drop policy "give own card" on storage.objects;
revoke all on function public.id_by_phone(), public.id_claim(text, integer, text, boolean, uuid, boolean), public.id_forget(), public.id_list() from public, anon;
grant execute on function public.id_by_phone(), public.id_claim(text, integer, text, boolean, uuid, boolean), public.id_forget(), public.id_list() to authenticated;
