-- The team that runs the app: one owner, and people with powers. Every decision is written down.
-- Powers: posts (held posts, photos, offers, reports), people (confirm teachers and staff), news (notices, surveys), ids_m (student ID cards of men).
-- Cards of women are opened by nobody on the team, the owner included: only by the woman who looks after that hostel's group.
create table public.team (person uuid primary key references public.profiles(id) on delete cascade, title text not null default '' check (char_length(title) <= 60), owner boolean not null default false,
  powers text[] not null default '{}' check (powers <@ array['posts', 'people', 'news', 'ids_m']), told boolean not null default false, created_at timestamptz not null default now());
create unique index team_one_owner on public.team (owner) where owner;
create table public.team_invites (email text primary key check (email = lower(btrim(email)) and email ~ '^[^@ ]+@[^@ ]+\.[^@ ]+$'), title text not null default '' check (char_length(title) <= 60), powers text[] not null check (powers <@ array['posts', 'people', 'news', 'ids_m']), created_at timestamptz not null default now());
create table public.team_log (id bigint generated always as identity primary key, actor uuid references public.profiles(id) on delete set null, what text not null, about text not null default '', created_at timestamptz not null default now());
create index team_log_actor on public.team_log (actor);
alter table public.team enable row level security; alter table public.team_invites enable row level security; alter table public.team_log enable row level security;   -- no policies: only the functions below
revoke all on public.team, public.team_invites, public.team_log from anon, authenticated;
insert into public.team (person, owner, told) select id, true, true from public.profiles where admin order by created_at limit 1;
insert into public.team (person, powers, told) select id, array['posts', 'people', 'news', 'ids_m'], true from public.profiles where admin on conflict (person) do nothing;

-- One or more people who look after a group: they let people in, take out messages and people, and in a hostel they check the ID cards.
create table public.space_admins (space uuid not null references public.spaces(id) on delete cascade, person uuid not null references public.profiles(id) on delete cascade, by uuid references public.profiles(id) on delete set null, created_at timestamptz not null default now(), primary key (space, person));
create index space_admins_person on public.space_admins (person); create index space_admins_by on public.space_admins (by);
alter table public.space_admins enable row level security; revoke all on public.space_admins from anon, authenticated;
create function private.keeps(s uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.space_admins a join public.space_members m on m.space = a.space and m.person = a.person join public.profiles x on x.id = a.person where a.space = s and a.person = (select auth.uid()) and not x.blocked)
$$;

create function private.can(p text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.team t join public.profiles x on x.id = t.person where t.person = (select auth.uid()) and x.admin and not x.blocked and (t.owner and p <> 'ids_f' or p = any (t.powers)))
$$;
-- Whose card may I check: a man's with the power for it, anybody's in the hostel that I look after.
create function private.may_check(h uuid, s text) returns boolean language sql stable security definer set search_path = '' as $$ select private.can('ids_' || s) or (private.keeps(h) and exists (select 1 from public.spaces x where x.id = h and x.kind = 'hostel')) $$;
create function private.is_owner() returns boolean language sql stable security definer set search_path = '' as $$ select exists (select 1 from public.team t join public.profiles x on x.id = t.person where t.person = (select auth.uid()) and t.owner and x.admin and not x.blocked) $$;
create function private.note(what text, about text) returns void language sql security definer set search_path = '' as $$ insert into public.team_log (actor, what, about) select (select auth.uid()), what, left(about, 160) $$;

-- What was open to every admin now asks for the power it needs.
do $$ declare r record; d text; begin
  for r in select * from (values ('talk_ok', 'posts'), ('close_group', 'posts'), ('held_list', 'posts'), ('held_decide', 'posts'), ('held_words', 'posts'), ('held_word', 'posts'), ('talk_list', 'posts'), ('talk_drop', 'posts'), ('sees', 'posts'), ('may_confirm', 'people'), ('audience_size', 'news'), ('survey_results', 'news')) v(f, p) loop
    for d in select pg_get_functiondef(p.oid) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname in ('public', 'private') and p.proname = r.f loop
      if position('private.is_admin()' in d) = 0 then raise exception '% is not as expected', r.f; end if;
      execute replace(d, 'private.is_admin()', format('private.can(%L)', r.p));
    end loop;
  end loop;
  for r in select schemaname, tablename, policyname, qual, with_check, case when tablename in ('notices', 'surveys') then 'news' else 'posts' end p from pg_policies where coalesce(qual, '') || coalesce(with_check, '') like '%private.is_admin()%' and policyname not like '%card%' loop
    execute format('alter policy %I on %I.%I', r.policyname, r.schemaname, r.tablename) || coalesce(' using (' || replace(r.qual, 'private.is_admin()', format('private.can(%L)', r.p)) || ')', '') || coalesce(' with check (' || replace(r.with_check, 'private.is_admin()', format('private.can(%L)', r.p)) || ')', '');
  end loop;
end $$;

-- Cards of women and cards of men are two different powers.
create function private.may_see_card(path text) returns boolean language sql stable security definer set search_path = '' as $$ select exists (select 1 from public.student_ids i where i.card = path and i.card <> '' and private.may_check(i.space, i.sex)) $$;
drop policy "open own card or as admin" on storage.objects; drop policy "delete own card or as admin" on storage.objects;
create policy "open own card or with the power" on storage.objects for select to authenticated using (bucket_id = 'cards' and ((storage.foldername(name))[1] = (select auth.uid())::text or private.may_see_card(name)));
create function private.checks() returns boolean language sql stable security definer set search_path = '' as $$ select private.can('ids_m') or exists (select 1 from public.space_admins a join public.spaces x on x.id = a.space where a.person = (select auth.uid()) and x.kind = 'hostel') $$;
create policy "delete own card or with the power" on storage.objects for delete to authenticated using (bucket_id = 'cards' and ((storage.foldername(name))[1] = (select auth.uid())::text or (select private.checks())));
create or replace function public.id_list() returns table (person uuid, name text, line text, num text, joined integer, sex text, lateral_entry boolean, hostel_name text, card text, twin boolean, created_at timestamptz) language sql stable security definer set search_path = '' as $$
  select p.id, p.name, private.line(p), i.num, i.joined, i.sex, i.lateral_entry, coalesce(s.name, ''), i.card, exists (select 1 from public.student_ids o where o.num = i.num and o.person <> i.person), i.created_at
  from public.student_ids i join public.profiles p on p.id = i.person left join public.spaces s on s.id = i.space where i.state = 'waiting' and private.may_check(i.space, i.sex) order by i.sex, i.created_at limit 100
$$;
do $$ declare d text; begin
  select pg_get_functiondef('public.id_decide(uuid, boolean, text)'::regprocedure) into d;
  if position('if not private.is_admin() then' in d) = 0 then raise exception 'id_decide is not as expected'; end if;
  execute replace(d, 'if not private.is_admin() then', 'if not exists (select 1 from public.student_ids c where c.person = who and private.may_check(c.space, c.sex)) or who = (select auth.uid()) and not private.is_owner() then');
end $$;
-- A hostel has one door: the ID card. Other closed groups: the starter or the admin of the group lets people in.
create or replace function private.may_let(s uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.spaces x where x.id = s and x.gate and x.kind <> 'hostel' and (x.owner = (select auth.uid()) or private.keeps(s) or (x.owner is null and private.can('posts'))))
$$;
-- The admin of a group may take out its messages.
alter policy "delete posts" on public.posts using (author = (select auth.uid()) or private.can('posts') or private.keeps(space));
do $$ declare d text; begin
  select pg_get_functiondef('public.id_save(text, integer, text, boolean, uuid, text)'::regprocedure) into d;
  if position('i.state = ''waiting'' and i.person <> me) and exists (select 1 from public.push_subs s join public.profiles p on p.id = s.person where p.admin) then perform private.push_out(''card'', ''x'', 0)' in d) = 0 then raise exception 'id_save is not as expected'; end if;
  execute replace(d, 'i.state = ''waiting'' and i.person <> me) and exists (select 1 from public.push_subs s join public.profiles p on p.id = s.person where p.admin) then perform private.push_out(''card'', ''x'', 0)', 'i.state = ''waiting'' and i.person <> me and i.space = hostel) then perform private.push_out(''card'', me::text, 0)');
end $$;

-- The log. Only what the team does to others is written down.
create function private.log_change() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() and not exists (select 1 from public.space_admins where person = (select auth.uid())) then return null; end if;
  if tg_table_name = 'profiles' then perform private.note('confirmed', new.name);
  elsif tg_table_name = 'notices' then perform private.note(case when tg_op = 'INSERT' then 'sent the notice' else 'took back the notice' end, case when tg_op = 'INSERT' then new.title else old.title end);
  elsif tg_table_name = 'student_ids' then if current_setting('pantnagar.quiet', true) = '1' then return null; end if; perform private.note(case new.state when 'ok' then 'checked the ID of' else 'sent back the ID of' end, case when new.sex = 'm' then (select name from public.profiles where id = new.person) else 'a student in ' || coalesce((select name from public.spaces where id = new.space), 'a hostel') end);
  elsif tg_table_name = 'talk' then
    if tg_op = 'DELETE' then if old.person <> (select auth.uid()) then perform private.note('removed a post', left(old.body, 60)); end if; elsif new.ok and not old.ok or old.hidden and not new.hidden then perform private.note('let a post through', left(new.body, 60)); end if;
  elsif tg_table_name = 'posts' then
    if tg_op = 'DELETE' then if old.author <> (select auth.uid()) then perform private.note('removed a group message of', old.by_name); end if; elsif old.hidden and not new.hidden then perform private.note('let a group message through of', new.by_name); end if;
  elsif tg_table_name = 'offers' then
    if tg_op = 'DELETE' then if old.owner <> (select auth.uid()) then perform private.note('removed the offer', old.title); end if; elsif old.hidden and not new.hidden and new.owner <> (select auth.uid()) then perform private.note('let the offer through', new.title); end if;
  end if;
  return null;
end $$;
create trigger team_log_people after update of confirmed on public.profiles for each row when (new.confirmed and not old.confirmed) execute function private.log_change();
create trigger team_log_notices after insert or delete on public.notices for each row execute function private.log_change();
create trigger team_log_ids after update of state on public.student_ids for each row when (new.state is distinct from old.state and new.state <> 'waiting') execute function private.log_change();
create trigger team_log_talk after update of ok, hidden or delete on public.talk for each row execute function private.log_change();
create trigger team_log_posts after update of hidden or delete on public.posts for each row execute function private.log_change();
create trigger team_log_offers after update of hidden or delete on public.offers for each row execute function private.log_change();

create function public.team_me() returns jsonb language sql stable security definer set search_path = '' as $$
  select case when private.is_admin() or g.n > 0 then jsonb_build_object('team', private.is_admin(), 'owner', coalesce(t.owner, false), 'title', coalesce(t.title, ''), 'powers', case when t.owner then array['posts', 'people', 'news', 'ids_m'] else coalesce(t.powers, '{}') end, 'told', coalesce(t.told, true), 'groups', g.l,
    'ids', (select count(*) from public.student_ids i where i.state = 'waiting' and private.may_check(i.space, i.sex)),
    'people', case when private.can('people') then (select count(*) from public.profiles where role in ('teacher', 'retired', 'staff') and listed and not confirmed and not blocked) else 0 end,
    'posts', case when private.can('posts') then (select count(*) from public.held_list()) + (select count(*) from public.talk where not ok or hidden) else 0 end) end
  from (select count(*) n, coalesce(jsonb_agg(a.space), '[]') l from public.space_admins a where a.person = (select auth.uid())) g left join public.team t on t.person = (select auth.uid())
$$;

-- Who may choose the admin of a group: the one who started it; for groups without a starter, the team; for a women's hostel, only the owner, who has met her.
create function private.may_choose(s uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.spaces x where x.id = s and (x.owner = (select auth.uid()) or (x.owner is null and case when x.kind = 'hostel' and x.sex <> 'm' then private.is_owner() else private.can('people') end)))
$$;
create function public.keepers() returns table (id uuid, kind text, name text, sex text, people bigint, admins text, waiting bigint) language sql stable security definer set search_path = '' as $$
  select x.id, x.kind, x.name, x.sex, (select count(*) from public.space_members m where m.space = x.id), coalesce((select string_agg(p.name, ', ' order by a.created_at) from public.space_admins a join public.profiles p on p.id = a.person where a.space = x.id), ''), (select count(*) from public.student_ids i where i.space = x.id and i.state = 'waiting')
  from public.spaces x where private.is_admin() and x.kind <> 'campus' and private.may_choose(x.id) order by x.kind = 'hostel' desc, 5 desc, x.name limit 300
$$;
-- People of the group, and in a hostel those who wait for it. For a women's hostel: women only.
create function public.keeper_people(s uuid) returns table (person uuid, name text, line text, icon text, admin boolean, inside boolean) language sql stable security definer set search_path = '' as $$
  select p.id, p.name, private.line(p), p.icon, exists (select 1 from public.space_admins a where a.space = s and a.person = p.id), exists (select 1 from public.space_members m where m.space = s and m.person = p.id)
  from public.profiles p where private.may_choose(s) and p.ready and not p.blocked and (exists (select 1 from public.space_members m where m.space = s and m.person = p.id) or exists (select 1 from public.student_ids i where i.space = s and i.person = p.id and i.state = 'waiting')) order by 5 desc, p.name limit 500
$$;
-- Making a waiting student the admin of a hostel is the owner's word for that student: the card is not opened, and is deleted (its address comes back).
create function public.keeper_set(s uuid, who uuid, yes boolean) returns text language plpgsql security definer set search_path = '' as $$
declare x public.spaces; i public.student_ids; c text := '';
begin
  select * into x from public.spaces where id = s; if x.id is null or not private.may_choose(s) then raise exception 'not allowed' using errcode = '42501'; end if;
  if not yes then delete from public.space_admins where space = s and person = who; if private.is_admin() then perform private.note('took back an admin of ' || x.name || ':', (select name from public.profiles where id = who)); end if; return ''; end if;
  if x.kind = 'hostel' then
    select * into i from public.student_ids where person = who;
    if i.person is null or i.space is distinct from s or (x.sex <> '' and i.sex <> x.sex) then raise exception 'id first' using errcode = 'P0001'; end if;
    c := i.card; perform set_config('pantnagar.quiet', '1', true); if i.state <> 'ok' then update public.student_ids set state = 'ok', why = '', card = '', decided_at = now() where person = who; end if;
    perform private.into_hostel(who, s);
  elsif not exists (select 1 from public.space_members where space = s and person = who) then raise exception 'not valid' using errcode = '22023'; end if;
  insert into public.space_admins (space, person, by) values (s, who, (select auth.uid())) on conflict do nothing;
  if private.is_admin() then perform private.note('chose an admin for ' || x.name || ':', (select name from public.profiles where id = who)); end if;
  if exists (select 1 from public.push_subs where person = who) then perform private.push_out('keeper', s || '|' || who, 0); end if;
  return case when i.state <> 'ok' then c else '' end;
end $$;
create function public.group_remove(s uuid, who uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if who = (select auth.uid()) or not exists (select 1 from public.spaces x where x.id = s and private.stays(x.kind) and (x.owner = (select auth.uid()) or private.keeps(s)) and x.owner is distinct from who) then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.space_admins where space = s and person = who; delete from public.space_members where space = s and person = who;
end $$;
create function public.group_admins(s uuid) returns table (person uuid, name text) language sql stable security definer set search_path = '' as $$ select p.id, p.name from public.space_admins a join public.profiles p on p.id = a.person where a.space = s and private.in_space(s) order by a.created_at $$;
create function public.team_told() returns void language sql security definer set search_path = '' as $$ update public.team set told = true where person = (select auth.uid()) $$;
create function public.team_list() returns table (person uuid, name text, line text, icon text, title text, owner boolean, powers text[], last_seen timestamptz) language sql stable security definer set search_path = '' as $$
  select p.id, p.name, private.line(p), p.icon, t.title, t.owner, t.powers, p.last_seen from public.team t join public.profiles p on p.id = t.person where private.is_admin() order by t.owner desc, t.created_at
$$;
create function public.team_history() returns table (who text, what text, about text, created_at timestamptz) language sql stable security definer set search_path = '' as $$
  select coalesce(p.name, 'Somebody who left'), l.what, l.about, l.created_at from public.team_log l left join public.profiles p on p.id = l.actor where private.is_admin() order by l.id desc limit 60
$$;
-- For the owner only: who has an account by that name. The address is shortened; it helps to tell two people with one name apart.
create function public.team_find(q text) returns table (person uuid, name text, line text, icon text, hint text, joined timestamptz) language sql stable security definer set search_path = '' as $$
  select p.id, p.name, coalesce(nullif(private.line(p), ''), p.year), p.icon, regexp_replace(p.email, '^(.{4}).*(.{3})@(.*)$', '\1…\2@\3'), p.created_at from public.profiles p
  where private.is_owner() and p.ready and not p.blocked and char_length(btrim(q)) >= 3 and not exists (select 1 from public.team t where t.person = p.id) and position(lower(btrim(q)) in lower(p.name || ' ' || p.email)) > 0 order by p.name limit 12
$$;
create function public.team_set(who uuid, new_title text, new_powers text[]) returns void language plpgsql security definer set search_path = '' as $$
declare fresh boolean;
begin
  if not private.is_owner() or who = (select auth.uid()) then raise exception 'not allowed' using errcode = '42501'; end if;
  if not exists (select 1 from public.profiles where id = who and ready and not blocked) then raise exception 'not valid' using errcode = '22023'; end if;
  fresh := not exists (select 1 from public.team where person = who);
  insert into public.team (person, title, powers) values (who, left(btrim(coalesce(new_title, '')), 60), coalesce(new_powers, '{}')) on conflict (person) do update set title = excluded.title, powers = excluded.powers;
  update public.profiles set admin = true where id = who and not admin;
  perform private.note(case when fresh then 'added to the team' else 'changed the powers of' end, (select name from public.profiles where id = who));
  if fresh and exists (select 1 from public.push_subs where person = who) then perform private.push_out('team', who::text, 0); end if;
end $$;
create function public.team_drop(who uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_owner() or who = (select auth.uid()) then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.team where person = who; if not found then return; end if;
  update public.profiles set admin = false where id = who; perform private.note('took out of the team', (select name from public.profiles where id = who));
end $$;
create function public.team_waiting() returns table (email text, title text, powers text[]) language sql stable security definer set search_path = '' as $$ select i.email, i.title, i.powers from public.team_invites i where private.is_owner() order by i.created_at $$;
create function public.team_invite(mail text, new_title text, new_powers text[]) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_owner() then raise exception 'not allowed' using errcode = '42501'; end if;
  if (select count(*) from public.team_invites) >= 30 then raise exception 'not valid' using errcode = '22023'; end if;
  insert into public.team_invites as t (email, title, powers) values (lower(btrim(mail)), left(btrim(coalesce(new_title, '')), 60), coalesce(new_powers, '{}')) on conflict (email) do update set title = excluded.title, powers = excluded.powers;
end $$;
create function public.team_uninvite(mail text) returns void language plpgsql security definer set search_path = '' as $$ begin if not private.is_owner() then raise exception 'not allowed' using errcode = '42501'; end if; delete from public.team_invites where email = lower(btrim(mail)); end $$;

create function private.no_admin_outside() returns trigger language plpgsql security definer set search_path = '' as $$ begin delete from public.space_admins where space = old.space and person = old.person; return null; end $$;
create trigger no_admin_outside after delete on public.space_members for each row execute function private.no_admin_outside();
revoke all on function private.no_admin_outside() from public, anon, authenticated;

-- An invited address becomes a teammate by itself only when Google says that the address is theirs. A typed address proves nothing.
create function private.invited() returns trigger language plpgsql security definer set search_path = '' as $$
declare i public.team_invites;
begin
  select * into i from public.team_invites where email = lower(new.email); if i.email is null or not new.ready or new.blocked then return null; end if;
  if not exists (select 1 from auth.users u where u.id = new.id and lower(u.email) = i.email and u.email_confirmed_at is not null and u.raw_app_meta_data ->> 'provider' = 'google') then return null; end if;
  insert into public.team (person, title, powers) values (new.id, i.title, i.powers) on conflict (person) do nothing;
  update public.profiles set admin = true where id = new.id; delete from public.team_invites where email = i.email; return null;
end $$;
create trigger invited after insert or update of ready, email on public.profiles for each row execute function private.invited();

alter function public.push_job(text, text, integer) set schema private; alter function private.push_job(text, text, integer) rename to push_job_before_team;
create function public.push_job(what text, row_id text, page integer) returns jsonb language sql stable security definer set search_path = '' as $$
  select case what
    when 'team' then (select jsonb_build_object('title', 'You are on the team', 'body', 'You can now help run the Pantnagar Campus app.', 'url', '#dashboard', 'tag', 'team', 'to', (select coalesce(jsonb_agg(jsonb_build_object('e', s.endpoint, 'k', s.p256dh, 'a', s.auth)), '[]') from public.push_subs s where s.person = t.person)) from public.team t where t.person::text = row_id)
    when 'card' then (select jsonb_build_object('title', 'Student IDs are waiting', 'body', coalesce(h.name, 'Look at them') || ': check them, so that the hostel group opens.', 'url', '#ids', 'tag', 'ids', 'to', (select coalesce(jsonb_agg(jsonb_build_object('e', s.endpoint, 'k', s.p256dh, 'a', s.auth)), '[]') from public.push_subs s
      where (i.sex = 'm' and exists (select 1 from public.team t where t.person = s.person and (t.owner or 'ids_m' = any (t.powers)))) or exists (select 1 from public.space_admins a where a.space = i.space and a.person = s.person))) from public.student_ids i left join public.spaces h on h.id = i.space where i.person::text = row_id)
    when 'keeper' then (select jsonb_build_object('title', 'You look after ' || x.name, 'body', 'You can let people in and keep the group in order.', 'url', '#groups/' || x.id, 'tag', 'keeper', 'to', (select coalesce(jsonb_agg(jsonb_build_object('e', s.endpoint, 'k', s.p256dh, 'a', s.auth)), '[]') from public.push_subs s where s.person::text = split_part(row_id, '|', 2))) from public.spaces x where x.id::text = split_part(row_id, '|', 1))
    else private.push_job_before_team(what, row_id, page) end
$$;
revoke all on function public.push_job(text, text, integer), private.push_job_before_team(text, text, integer) from public, anon, authenticated; grant execute on function public.push_job(text, text, integer) to service_role;

revoke all on function private.keeps(uuid), private.may_check(uuid, text), private.checks(), private.may_choose(uuid), private.can(text), private.is_owner(), private.note(text, text), private.may_see_card(text), private.log_change(), private.invited() from public, anon, authenticated;
grant execute on function private.can(text), private.may_see_card(text), private.keeps(uuid), private.checks() to authenticated;   -- used in row rules
revoke all on function public.keepers(), public.keeper_people(uuid), public.keeper_set(uuid, uuid, boolean), public.group_remove(uuid, uuid), public.group_admins(uuid), public.team_me(), public.team_told(), public.team_list(), public.team_history(), public.team_find(text), public.team_set(uuid, text, text[]), public.team_drop(uuid), public.team_waiting(), public.team_invite(text, text, text[]), public.team_uninvite(text) from public, anon;
grant execute on function public.keepers(), public.keeper_people(uuid), public.keeper_set(uuid, uuid, boolean), public.group_remove(uuid, uuid), public.group_admins(uuid), public.team_me(), public.team_told(), public.team_list(), public.team_history(), public.team_find(text), public.team_set(uuid, text, text[]), public.team_drop(uuid), public.team_waiting(), public.team_invite(text, text, text[]), public.team_uninvite(text) to authenticated;
