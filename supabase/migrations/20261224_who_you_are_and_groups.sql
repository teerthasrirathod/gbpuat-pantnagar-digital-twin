-- Who a person is (student, alumni, teacher, retired teacher, staff), and shared groups that follow from it.
-- What a person says about themselves is a claim. Groups for teachers, retired teachers and staff therefore open only after
-- somebody confirmed the person; every other group is open to anyone whose answers match it.

alter table public.profiles
  add column role text not null default '' check (role in ('', 'student', 'alumni', 'teacher', 'retired', 'staff', 'driver')),
  add column degree text not null default '' check (char_length(degree) <= 40),
  add column department text not null default '' check (char_length(department) <= 80),
  add column lab text not null default '' check (char_length(lab) <= 80),
  add column work text not null default '' check (char_length(work) <= 80),
  add column from_year int check (from_year between 1950 and 2100),
  add column to_year int check (to_year between 1950 and 2100),
  add column listed boolean not null default false,     -- has seen that their name and studies are shown to their groups, and said yes
  add column confirmed boolean not null default false;  -- set only by private rules below
grant update (role, degree, department, lab, work, from_year, to_year, listed) on public.profiles to authenticated;

-- A new name or a new role has to be confirmed again.
create function private.recheck() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if new.role <> old.role or new.name <> old.name or new.college <> old.college then new.confirmed := false; end if;
  return new;
end $$;
create trigger recheck before update of role, name, college on public.profiles for each row execute function private.recheck();

create table public.spaces (
  id uuid primary key default gen_random_uuid(),
  key text not null unique,
  kind text not null check (kind in ('campus', 'class', 'batch', 'department', 'college', 'alumni', 'teachers', 'retired', 'staff')),
  name text not null check (char_length(name) <= 160),
  created_at timestamptz not null default now()
);
create table public.space_members (
  space uuid not null references public.spaces (id) on delete cascade,
  person uuid not null references public.profiles (id) on delete cascade,
  primary key (space, person)
);
create index space_members_person on public.space_members (person);

create function private.in_space(s uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.space_members m where m.space = s and m.person = (select auth.uid()))
$$;
create function private.line(p public.profiles) returns text language sql immutable set search_path = '' as $$
  select case p.role
    when 'student' then concat_ws(', ', nullif(p.degree, ''), nullif(p.department, ''), p.year)
    when 'alumni' then concat_ws(', ', nullif(concat_ws(' ', nullif(p.degree, ''), p.to_year::text), ''), nullif(p.department, ''), nullif(p.work, ''))
    when 'teacher' then concat_ws(', ', coalesce(nullif(p.work, ''), 'Teacher'), nullif(p.department, ''))
    when 'retired' then concat_ws(', ', 'Retired teacher', nullif(p.department, ''))
    when 'staff' then concat_ws(', ', coalesce(nullif(p.work, ''), 'Staff'), nullif(p.department, ''))
    else '' end
$$;

-- Puts a person in the groups that follow from their answers, and takes them out of the others.
create function private.place() returns trigger language plpgsql security definer set search_path = '' as $$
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
  delete from public.space_members where person = new.id and space <> all (keep);
  return null;
end $$;
create trigger place after update of name, role, degree, department, college, year, to_year, ready, listed, confirmed, blocked on public.profiles for each row execute function private.place();

create table public.posts (
  id bigint generated always as identity primary key,
  space uuid not null references public.spaces (id) on delete cascade,
  author uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  by_name text not null default '',
  by_line text not null default '',
  by_ok boolean not null default false,
  body text not null check (char_length(btrim(body)) between 1 and 1000),
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index posts_space on public.posts (space, id desc);
create index posts_author on public.posts (author, created_at desc);
create function private.check_post() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select p.name, private.line(p), p.confirmed into new.by_name, new.by_line, new.by_ok from public.profiles p where p.id = new.author;
  if (select count(*) from public.posts where author = new.author and created_at > now() - interval '1 hour') >= 60 then raise exception 'too many messages' using errcode = 'P0001'; end if;
  return new;
end $$;
create trigger check_post before insert on public.posts for each row execute function private.check_post();

create table public.post_reports (
  post bigint not null references public.posts (id) on delete cascade,
  reporter uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (post, reporter)
);
create index post_reports_reporter on public.post_reports (reporter);
create function private.after_post_report() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.post_reports where post = new.post) >= 3 then update public.posts set hidden = true where id = new.post; end if;
  return null;
end $$;
create trigger after_post_report after insert on public.post_reports for each row execute function private.after_post_report();

alter table public.spaces enable row level security;
alter table public.space_members enable row level security;  -- no policies: read only through the functions below
alter table public.posts enable row level security;
alter table public.post_reports enable row level security;
revoke all on public.spaces, public.space_members, public.posts, public.post_reports from anon, authenticated;
create policy "see own groups" on public.spaces for select to authenticated using (private.in_space(id));
create policy "read posts" on public.posts for select to authenticated using (private.in_space(space) and (not hidden or author = (select auth.uid())));
create policy "write posts" on public.posts for insert to authenticated with check (author = (select auth.uid()) and private.in_space(space) and private.may_post());
create policy "delete posts" on public.posts for delete to authenticated using (author = (select auth.uid()) or private.is_admin());
create policy "report posts" on public.post_reports for insert to authenticated with check (reporter = (select auth.uid()) and private.may_post() and exists (select 1 from public.posts p where p.id = post));
grant select on public.spaces to authenticated;
grant select, delete on public.posts to authenticated;
grant insert (space, body) on public.posts to authenticated;
grant insert (post) on public.post_reports to authenticated;

-- My groups with how many people are in them and the newest message.
create function public.my_spaces() returns table (id uuid, kind text, name text, people bigint, last_id bigint, last_by text, last_body text, last_at timestamptz) language sql stable security definer set search_path = '' as $$
  select s.id, s.kind, s.name, (select count(*) from public.space_members x where x.space = s.id), p.id, p.by_name, left(p.body, 120), p.created_at
  from public.space_members m join public.spaces s on s.id = m.space
  left join lateral (select * from public.posts q where q.space = s.id and not q.hidden order by q.id desc limit 1) p on true
  where m.person = (select auth.uid())
$$;
-- The people in one of my groups. Never an email address or a phone number.
create function public.space_people(s uuid) returns table (name text, line text, lab text, ok boolean) language sql stable security definer set search_path = '' as $$
  select p.name, private.line(p), p.lab, p.confirmed from public.space_members m join public.profiles p on p.id = m.person
  where m.space = s and private.in_space(s) order by p.confirmed desc, p.name limit 500
$$;
-- Confirming teachers, retired teachers and staff: an admin, or a confirmed teacher of the same college.
create function private.may_confirm(p public.profiles) returns boolean language sql stable security definer set search_path = '' as $$
  select p.id <> (select auth.uid()) and (private.is_admin() or exists (select 1 from public.profiles me where me.id = (select auth.uid()) and me.role = 'teacher' and me.confirmed and not me.blocked and me.college = p.college))
$$;
create function public.people_waiting() returns table (id uuid, name text, line text, college text) language sql stable security definer set search_path = '' as $$
  select p.id, p.name, private.line(p), p.college from public.profiles p where p.role in ('teacher', 'retired', 'staff') and p.listed and not p.confirmed and not p.blocked and private.may_confirm(p) order by p.created_at limit 200
$$;
create function public.confirm_person(who uuid) returns boolean language plpgsql security definer set search_path = '' as $$
declare p public.profiles;
begin
  select * into p from public.profiles where id = who;
  if p.id is null or p.role not in ('teacher', 'retired', 'staff') or not private.may_confirm(p) then raise exception 'not allowed' using errcode = '42501'; end if;
  update public.profiles set confirmed = true where id = who;
  return true;
end $$;
revoke all on function public.my_spaces(), public.space_people(uuid), public.people_waiting(), public.confirm_person(uuid) from public, anon;
grant execute on function public.my_spaces(), public.space_people(uuid), public.people_waiting(), public.confirm_person(uuid) to authenticated;
revoke all on function private.recheck(), private.place(), private.check_post(), private.after_post_report(), private.in_space(uuid), private.line(public.profiles), private.may_confirm(public.profiles) from public, anon, authenticated;
grant execute on function private.in_space(uuid) to authenticated;
