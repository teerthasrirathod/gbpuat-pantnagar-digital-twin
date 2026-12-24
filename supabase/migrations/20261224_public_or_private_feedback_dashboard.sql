-- Public or private accounts, a short profile, feedback, how many people are here, and a dashboard for admins.

alter table public.profiles
  add column seen_as text not null default '' check (seen_as in ('', 'public', 'private')),  -- '' = never asked: only their own groups see them, as before
  add column about text not null default '' check (char_length(about) <= 300),
  add column skills text not null default '' check (char_length(skills) <= 200),
  add column link text not null default '' check (char_length(link) <= 200 and (link = '' or link ~ '^https://[^[:space:]<>"]+$'));
grant update (seen_as, about, skills, link) on public.profiles to authenticated;

-- People in one of my groups: private people are left out, and a public person's page can be opened.
drop function public.space_people(uuid);
create function public.space_people(s uuid) returns table (id uuid, name text, line text, lab text, ok boolean) language sql stable security definer set search_path = '' as $$
  select case when p.seen_as = 'public' then p.id end, p.name, private.line(p), p.lab, p.confirmed from public.space_members m join public.profiles p on p.id = m.person
  where m.space = s and private.in_space(s) and (p.seen_as <> 'private' or p.id = (select auth.uid())) order by p.confirmed desc, p.name limit 500
$$;

-- One person's page. Only for people who chose to be public, and yourself. Never an email address or a phone number.
create function public.person(who uuid) returns table (id uuid, name text, line text, college text, lab text, ok boolean, about text, skills text, link text, seen_as text) language sql stable security definer set search_path = '' as $$
  select p.id, p.name, private.line(p), p.college, p.lab, p.confirmed, p.about, p.skills, p.link, p.seen_as from public.profiles p
  where p.id = who and p.ready and not p.blocked and (p.id = (select auth.uid()) or p.seen_as = 'public')
$$;

-- Public people of one department, for the page of that department.
create function public.department_people(dept text) returns table (id uuid, name text, line text, ok boolean) language sql stable security definer set search_path = '' as $$
  select p.id, p.name, private.line(p), p.confirmed from public.profiles p
  where p.seen_as = 'public' and p.listed and p.ready and not p.blocked and p.department <> ''
    and lower(regexp_replace(p.department, '[^[:alnum:]]+', '', 'g')) = lower(regexp_replace(dept, '[^[:alnum:]]+', '', 'g'))
  order by p.confirmed desc, p.name limit 200
$$;

create table public.feedback (
  id bigint generated always as identity primary key,
  person uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  mood int not null check (mood between 1 and 5),
  body text not null default '' check (char_length(body) <= 600),
  created_at timestamptz not null default now()
);
create index feedback_person on public.feedback (person, created_at desc);
create function private.check_feedback() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.feedback where person = new.person and created_at > now() - interval '1 day') >= 10 then raise exception 'too many messages' using errcode = 'P0001'; end if;
  return new;
end $$;
create trigger check_feedback before insert on public.feedback for each row execute function private.check_feedback();
alter table public.feedback enable row level security;
revoke all on public.feedback from anon, authenticated;
create policy "give feedback" on public.feedback for insert to authenticated with check (person = (select auth.uid()) and private.may_post());
grant insert (mood, body) on public.feedback to authenticated;

create function public.people_count() returns bigint language sql stable security definer set search_path = '' as $$
  select count(*) from public.profiles where ready and not blocked
$$;

-- For admins only. Names and studies, never contact details.
create function public.dashboard() returns jsonb language plpgsql stable security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  return jsonb_build_object(
    'people', (select count(*) from public.profiles where ready),
    'today', (select count(*) from public.profiles where ready and (created_at at time zone 'Asia/Kolkata')::date = (now() at time zone 'Asia/Kolkata')::date),
    'active', (select count(*) from public.profiles where ready and last_seen > now() - interval '7 days'),
    'installed', (select count(*) from public.profiles where ready and installed),
    'answered', (select count(*) from public.profiles where ready and role <> '' and listed),
    'notified', (select count(distinct person) from public.push_subs),
    'offers', (select count(*) from public.offers where not hidden),
    'posts', (select count(*) from public.posts where not hidden),
    'waiting', (select count(*) from public.profiles where role in ('teacher', 'retired', 'staff') and listed and not confirmed and not blocked),
    'roles', (select coalesce(jsonb_object_agg(r, n), '{}') from (select case when year = 'Driver' then 'driver' when role = '' then 'not said' else role end r, count(*) n from public.profiles where ready group by 1) x),
    'days', (select jsonb_agg(jsonb_build_object('d', d::date, 'n', (select count(*) from public.profiles p where p.ready and (p.created_at at time zone 'Asia/Kolkata')::date = d::date)) order by d) from generate_series((now() at time zone 'Asia/Kolkata')::date - 13, (now() at time zone 'Asia/Kolkata')::date, interval '1 day') d),
    'newest', (select coalesce(jsonb_agg(x), '[]') from (select p.name, private.line(p) line, p.college, p.created_at, p.last_seen, p.installed from public.profiles p where p.ready order by p.created_at desc limit 300) x),
    'feedback', (select coalesce(jsonb_agg(x), '[]') from (select f.mood, f.body, f.created_at, p.name from public.feedback f join public.profiles p on p.id = f.person order by f.id desc limit 100) x)
  );
end $$;

revoke all on function public.space_people(uuid), public.person(uuid), public.department_people(text), public.people_count(), public.dashboard() from public, anon;
grant execute on function public.space_people(uuid), public.person(uuid), public.department_people(text), public.people_count(), public.dashboard() to authenticated;
revoke all on function private.check_feedback() from public, anon, authenticated;
