-- A picture or icon for each person, finding public people, groups that people start themselves, and surveys written by admins.

alter table public.profiles add column icon text not null default '' check (icon ~ '^([a-z]{0,20}|[0-9a-f-]{36}/face-[0-9a-z]{1,40}\.jpg)$');
grant update (icon) on public.profiles to authenticated;
-- A photo must be the person's own.
create function private.check_icon() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if position('/' in new.icon) > 0 and split_part(new.icon, '/', 1) <> new.id::text then raise exception 'not allowed' using errcode = '42501'; end if;
  return new;
end $$;
create trigger check_icon before update of icon on public.profiles for each row execute function private.check_icon();

drop function public.space_people(uuid); drop function public.person(uuid); drop function public.department_people(text);
create function public.space_people(s uuid) returns table (id uuid, name text, line text, lab text, ok boolean, icon text) language sql stable security definer set search_path = '' as $$
  select case when p.seen_as = 'public' then p.id end, p.name, private.line(p), p.lab, p.confirmed, p.icon from public.space_members m join public.profiles p on p.id = m.person
  where m.space = s and private.in_space(s) and (p.seen_as <> 'private' or p.id = (select auth.uid())) order by p.confirmed desc, p.name limit 500
$$;
create function public.person(who uuid) returns table (id uuid, name text, line text, college text, lab text, ok boolean, about text, skills text, link text, seen_as text, icon text) language sql stable security definer set search_path = '' as $$
  select p.id, p.name, private.line(p), p.college, p.lab, p.confirmed, p.about, p.skills, p.link, p.seen_as, p.icon from public.profiles p
  where p.id = who and p.ready and not p.blocked and (p.id = (select auth.uid()) or p.seen_as = 'public')
$$;
create function public.department_people(dept text) returns table (id uuid, name text, line text, ok boolean, icon text) language sql stable security definer set search_path = '' as $$
  select p.id, p.name, private.line(p), p.confirmed, p.icon from public.profiles p
  where p.seen_as = 'public' and p.listed and p.ready and not p.blocked and p.department <> ''
    and lower(regexp_replace(p.department, '[^[:alnum:]]+', '', 'g')) = lower(regexp_replace(dept, '[^[:alnum:]]+', '', 'g'))
  order by p.confirmed desc, p.name limit 200
$$;
-- Everybody who chose to be public. Each word typed must be somewhere in their name, studies or skills.
create function public.find_people(q text) returns table (id uuid, name text, line text, ok boolean, icon text, skills text) language sql stable security definer set search_path = '' as $$
  select p.id, p.name, private.line(p), p.confirmed, p.icon, p.skills from public.profiles p
  where p.seen_as = 'public' and p.listed and p.ready and not p.blocked and (select auth.uid()) is not null
    and not exists (select 1 from regexp_split_to_table(lower(left(btrim(q), 60)), '\s+') w where w <> '' and position(w in lower(concat_ws(' ', p.name, private.line(p), p.college, p.lab, p.skills, p.about))) = 0)
  order by p.last_seen desc limit 100
$$;

-- Groups that people start: to study, for a project, for a research question, or to get help.
alter table public.spaces drop constraint spaces_kind_check;
alter table public.spaces add constraint spaces_kind_check check (kind in ('campus', 'class', 'batch', 'department', 'college', 'alumni', 'teachers', 'retired', 'staff', 'made'));
alter table public.spaces add column purpose text not null default '' check (purpose in ('', 'study', 'project', 'research', 'help')),
  add column about text not null default '' check (char_length(about) <= 240),
  add column owner uuid references public.profiles (id) on delete set null;
create index spaces_owner on public.spaces (owner);
-- As before, but changing your studies no longer takes you out of a group you joined yourself.
create or replace function private.place() returns trigger language plpgsql security definer set search_path = '' as $$
declare want jsonb := '[]'; slug text := lower(regexp_replace(new.department, '[^[:alnum:]]+', '', 'g')); g jsonb; s uuid; keep uuid[] := '{}';
begin
  if new.ready and new.listed and not new.blocked and new.role not in ('', 'driver') then
    want := want || jsonb_build_object('k', 'campus', 't', 'campus', 'n', 'Everyone at Pantnagar');
    if slug <> '' and new.role <> 'staff' then want := want || jsonb_build_object('k', 'department:' || slug, 't', 'department', 'n', new.department); end if;
    if new.role = 'student' then
      want := want || jsonb_build_object('k', 'class:' || lower(new.college || ':' || new.degree || ':' || new.year || ':' || slug), 't', 'class', 'n', concat_ws(', ', nullif(new.degree, ''), nullif(new.department, ''), new.year));
      want := want || jsonb_build_object('k', 'college:' || lower(new.college), 't', 'college', 'n', 'College: ' || new.college);
    elsif new.role = 'alumni' then
      want := want || jsonb_build_object('k', 'alumni', 't', 'alumni', 'n', 'Pantnagar alumni');
      if new.to_year is not null then want := want || jsonb_build_object('k', 'batch:' || lower(new.college) || ':' || new.to_year, 't', 'batch', 'n', new.college || ', class of ' || new.to_year); end if;
    elsif new.role = 'teacher' then
      want := want || jsonb_build_object('k', 'college:' || lower(new.college), 't', 'college', 'n', 'College: ' || new.college);
      if new.confirmed then want := want || jsonb_build_object('k', 'teachers', 't', 'teachers', 'n', 'Teachers'); end if;
    elsif new.role = 'retired' and new.confirmed then
      want := want || jsonb_build_object('k', 'retired', 't', 'retired', 'n', 'Retired teachers');
    elsif new.role = 'staff' and new.confirmed then
      want := want || jsonb_build_object('k', 'staff', 't', 'staff', 'n', 'University staff');
    end if;
  end if;
  for g in select * from jsonb_array_elements(want) loop
    insert into public.spaces (key, kind, name) values (g ->> 'k', g ->> 't', g ->> 'n') on conflict (key) do nothing;
    select id into s from public.spaces where key = g ->> 'k';
    insert into public.space_members (space, person) values (s, new.id) on conflict do nothing;
    keep := keep || s;
  end loop;
  delete from public.space_members m where m.person = new.id and m.space <> all (keep) and (new.blocked or exists (select 1 from public.spaces x where x.id = m.space and x.kind <> 'made'));
  return null;
end $$;
create function public.start_group(title text, why text, about_it text) returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); s uuid; t text := btrim(regexp_replace(title, '\s+', ' ', 'g'));
begin
  if not private.may_post() then raise exception 'not allowed' using errcode = '42501'; end if;
  if char_length(t) not between 3 and 60 or why not in ('study', 'project', 'research', 'help') then raise exception 'not valid' using errcode = '22023'; end if;
  if (select count(*) from public.spaces where owner = me and created_at > now() - interval '1 day') >= 5 then raise exception 'too many groups' using errcode = 'P0001'; end if;
  insert into public.spaces (key, kind, name, purpose, about, owner) values ('made:' || gen_random_uuid(), 'made', t, why, left(btrim(about_it), 240), me) returning id into s;
  insert into public.space_members (space, person) values (s, me);
  return s;
end $$;
create function public.join_group(s uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.may_post() or not exists (select 1 from public.spaces where id = s and kind = 'made') then raise exception 'not allowed' using errcode = '42501'; end if;
  insert into public.space_members (space, person) values (s, (select auth.uid())) on conflict do nothing;
end $$;
create function public.leave_group(s uuid) returns void language sql security definer set search_path = '' as $$
  delete from public.space_members m using public.spaces x where x.id = m.space and x.kind = 'made' and m.space = s and m.person = (select auth.uid())
$$;
create function public.close_group(s uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  delete from public.spaces where id = s and kind = 'made' and (owner = (select auth.uid()) or private.is_admin());
  if not found then raise exception 'not allowed' using errcode = '42501'; end if;
end $$;
create function public.made_groups() returns table (id uuid, name text, purpose text, about text, people bigint, joined boolean, mine boolean, by_name text) language sql stable security definer set search_path = '' as $$
  select s.id, s.name, s.purpose, s.about, (select count(*) from public.space_members m where m.space = s.id), exists (select 1 from public.space_members m where m.space = s.id and m.person = (select auth.uid())), coalesce(s.owner = (select auth.uid()), false), coalesce(p.name, '')
  from public.spaces s left join public.profiles p on p.id = s.owner where s.kind = 'made' and (select auth.uid()) is not null order by s.created_at desc limit 200
$$;

-- Surveys ------------------------------------------------------------------------------------------------------
create table public.surveys (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 3 and 80),
  questions jsonb not null check (case when jsonb_typeof(questions) = 'array' then jsonb_array_length(questions) between 1 and 12 else false end and octet_length(questions::text) < 12000),
  audience jsonb not null default '{}' check (jsonb_typeof(audience) = 'object' and octet_length(audience::text) < 1000),   -- {"roles": [...], "college": "..."}; empty = everybody
  open boolean not null default true,
  by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index surveys_by on public.surveys (by);
create table public.survey_answers (
  survey uuid not null references public.surveys (id) on delete cascade,
  person uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  answers jsonb not null check (jsonb_typeof(answers) = 'array' and octet_length(answers::text) < 16000),
  created_at timestamptz not null default now(),
  primary key (survey, person)
);
create index survey_answers_person on public.survey_answers (person);
create function private.fits(p public.profiles, a jsonb) returns boolean language sql immutable set search_path = '' as $$
  select p.ready and not p.blocked and (coalesce(a -> 'roles', '[]') = '[]' or a -> 'roles' ? p.role) and (coalesce(a ->> 'college', '') = '' or a ->> 'college' = p.college)
$$;
create function private.asked(s uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.surveys v join public.profiles p on p.id = (select auth.uid()) where v.id = s and v.open and private.fits(p, v.audience))
$$;
alter table public.surveys enable row level security;
alter table public.survey_answers enable row level security;
revoke all on public.surveys, public.survey_answers from anon, authenticated;
create policy "admins read surveys" on public.surveys for select to authenticated using (private.is_admin());
create policy "admins write surveys" on public.surveys for insert to authenticated with check (private.is_admin());
create policy "admins close surveys" on public.surveys for update to authenticated using (private.is_admin()) with check (private.is_admin());
create policy "admins delete surveys" on public.surveys for delete to authenticated using (private.is_admin());
create policy "answer once" on public.survey_answers for insert to authenticated with check (person = (select auth.uid()) and private.asked(survey));
grant select, delete on public.surveys to authenticated;
grant insert (title, questions, audience), update (open) on public.surveys to authenticated;
grant insert (survey, answers) on public.survey_answers to authenticated;
-- Open surveys meant for me that I have not answered.
create function public.my_surveys() returns table (id uuid, title text, questions jsonb, created_at timestamptz) language sql stable security definer set search_path = '' as $$
  select v.id, v.title, v.questions, v.created_at from public.surveys v join public.profiles p on p.id = (select auth.uid())
  where v.open and private.fits(p, v.audience) and not exists (select 1 from public.survey_answers a where a.survey = v.id and a.person = p.id) order by v.created_at desc limit 20
$$;
create function public.audience_size(a jsonb) returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return (select jsonb_build_object('people', count(*), 'phones', count(*) filter (where exists (select 1 from public.push_subs s where s.person = p.id))) from public.profiles p where private.fits(p, a));
end $$;
create function public.survey_results(s uuid) returns table (name text, line text, answers jsonb, created_at timestamptz) language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return query select p.name, private.line(p), a.answers, a.created_at from public.survey_answers a join public.profiles p on p.id = a.person where a.survey = s order by a.created_at desc limit 5000;
end $$;
create function private.push_survey() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.surveys where created_at > now() - interval '1 day') > 5 then raise exception 'too many surveys today' using errcode = 'P0001'; end if;
  for n in 0 .. ((select count(*) from public.push_subs s join public.profiles p on p.id = s.person where private.fits(p, new.audience)) - 1) / 200 loop perform private.push_out('survey', new.id::text, n::int); end loop;
  return null;
end $$;
create trigger push_survey after insert on public.surveys for each row execute function private.push_survey();
create or replace function public.push_job(what text, row_id text, page int) returns jsonb language sql stable security definer set search_path = '' as $$
  select case what
    when 'message' then (select jsonb_build_object('title', 'Message from ' || coalesce(nullif(p.name, ''), 'someone'), 'body', 'About: ' || o.title, 'url', '#chats/' || m.offer || '.' || m.buyer, 'tag', m.offer || '.' || m.buyer,
        'to', (select coalesce(jsonb_agg(jsonb_build_object('e', s.endpoint, 'k', s.p256dh, 'a', s.auth)), '[]') from public.push_subs s where s.person = case when m.sender = m.buyer then m.seller else m.buyer end))
      from public.messages m join public.offers o on o.id = m.offer join public.profiles p on p.id = m.sender where m.id::text = row_id)
    when 'notice' then (select jsonb_build_object('title', n.title, 'body', n.body, 'url', '#news', 'tag', n.id,
        'to', (select coalesce(jsonb_agg(jsonb_build_object('e', x.endpoint, 'k', x.p256dh, 'a', x.auth)), '[]') from (select * from public.push_subs order by endpoint limit 200 offset page * 200) x))
      from public.notices n where n.id::text = row_id)
    when 'survey' then (select jsonb_build_object('title', v.title, 'body', 'A short survey. Tap to answer.', 'url', '#survey/' || v.id, 'tag', v.id,
        'to', (select coalesce(jsonb_agg(jsonb_build_object('e', x.endpoint, 'k', x.p256dh, 'a', x.auth)), '[]') from (select s.* from public.push_subs s join public.profiles p on p.id = s.person where private.fits(p, v.audience) order by s.endpoint limit 200 offset page * 200) x))
      from public.surveys v where v.id::text = row_id and v.open)
  end
$$;

revoke all on function public.space_people(uuid), public.person(uuid), public.department_people(text), public.find_people(text), public.start_group(text, text, text), public.join_group(uuid), public.leave_group(uuid), public.close_group(uuid), public.made_groups(), public.my_surveys(), public.audience_size(jsonb), public.survey_results(uuid) from public, anon;
grant execute on function public.space_people(uuid), public.person(uuid), public.department_people(text), public.find_people(text), public.start_group(text, text, text), public.join_group(uuid), public.leave_group(uuid), public.close_group(uuid), public.made_groups(), public.my_surveys(), public.audience_size(jsonb), public.survey_results(uuid) to authenticated;
revoke all on function private.check_icon(), private.fits(public.profiles, jsonb), private.asked(uuid), private.push_survey() from public, anon, authenticated;
grant execute on function private.asked(uuid) to authenticated;
