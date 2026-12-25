-- Proofreading of study guides, messages between two people, and papers students add to a class.

create table public.guide_reviews (
  course text not null check (course ~ '^[A-Z]{2,6}[0-9]{3}[A-Z]?$'),
  person uuid not null references public.profiles (id) on delete cascade,
  as_a text not null check (as_a in ('student', 'teacher')),
  ok boolean not null,
  created_at timestamptz not null default now(),
  primary key (course, person)
);
alter table public.guide_reviews enable row level security;
revoke all on public.guide_reviews from anon, authenticated;

create table public.direct (
  id bigint generated always as identity primary key,
  a uuid not null references public.profiles (id) on delete cascade,
  b uuid not null references public.profiles (id) on delete cascade,
  sender uuid not null,
  about text not null default '' check (char_length(about) <= 120),
  body text not null check (char_length(body) between 1 and 1000),
  read boolean not null default false,
  created_at timestamptz not null default now(),
  check (a < b and sender in (a, b))
);
create index direct_pair on public.direct (a, b, id desc);
create index direct_b on public.direct (b);
create index direct_sender on public.direct (sender, created_at);
alter table public.direct enable row level security;
revoke all on public.direct from anon, authenticated;

create table private.direct_blocks (by uuid not null references public.profiles (id) on delete cascade, who uuid not null references public.profiles (id) on delete cascade, created_at timestamptz not null default now(), primary key (by, who));

create table public.class_papers (
  class text not null check (class ~ '^[a-z]{2,20}$'),
  year integer not null check (year between 1 and 6),
  code text not null check (code ~ '^[A-Z]{2,6}[0-9]{3}[A-Z]?$'),
  person uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (class, year, code)
);
alter table public.class_papers enable row level security;
revoke all on public.class_papers from anon, authenticated;
grant select, delete on public.class_papers to authenticated;
grant insert (class, year, code) on public.class_papers to authenticated;
create policy "read class papers" on public.class_papers for select to authenticated using (true);
create policy "add class papers" on public.class_papers for insert to authenticated with check (person = (select auth.uid()) and private.may_post());
create policy "remove own class papers" on public.class_papers for delete to authenticated using (person = (select auth.uid()) or private.is_admin());
create function private.check_paper() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if (select count(*) from public.class_papers where person = new.person) >= 20 then raise exception 'too many papers' using errcode = 'P0001'; end if;
  return new;
end $$;
create trigger check_paper before insert on public.class_papers for each row execute function private.check_paper();

-- One may write first to somebody who chose to be seen, who proofreads a guide, or who runs the app. Everybody may answer.
create function private.may_write_to(other uuid) returns boolean language sql stable security definer set search_path to '' as $$
  select other <> (select auth.uid()) and private.may_post()
    and not exists (select 1 from private.direct_blocks k where (k.by = other and k.who = (select auth.uid())) or (k.by = (select auth.uid()) and k.who = other))
    and exists (select 1 from public.profiles p where p.id = other and p.ready and not p.blocked and (p.seen_as = 'public' or p.admin or private.is_admin()
      or exists (select 1 from public.guide_reviews r where r.person = other)
      or exists (select 1 from public.direct d where d.sender = other and d.a = least(other, (select auth.uid())) and d.b = greatest(other, (select auth.uid())))))
$$;

create function public.dm_send(other uuid, words text, regarding text default '') returns bigint language plpgsql security definer set search_path to '' as $$
declare me uuid := (select auth.uid()); n bigint;
begin
  if me is null or not private.may_write_to(other) then raise exception 'cannot write to this person' using errcode = 'P0001'; end if;
  if (select count(*) from public.direct where sender = me and created_at > now() - interval '1 hour') >= 60 then raise exception 'too many messages' using errcode = 'P0001'; end if;
  if not exists (select 1 from public.direct where a = least(me, other) and b = greatest(me, other))
    and (select count(distinct case when d.a = me then d.b else d.a end) from public.direct d where d.sender = me and d.created_at > now() - interval '1 day') >= 15 then raise exception 'too many messages' using errcode = 'P0001'; end if;
  insert into public.direct (a, b, sender, about, body) values (least(me, other), greatest(me, other), me, left(btrim(coalesce(regarding, '')), 120), left(btrim(words), 1000)) returning id into n;
  return n;
end $$;

create function public.dm_list() returns table (other uuid, name text, line text, body text, mine boolean, at timestamptz, unread integer) language sql stable security definer set search_path to '' as $$
  with me as (select (select auth.uid()) id), m as (select d.*, case when d.a = me.id then d.b else d.a end o from public.direct d, me where me.id in (d.a, d.b)),
    l as (select distinct on (m.o) m.* from m order by m.o, m.id desc)
  select l.o, p.name, private.line(p), l.body, l.sender = me.id, l.created_at, (select count(*)::int from m where m.o = l.o and m.sender = l.o and not m.read)
  from l join public.profiles p on p.id = l.o cross join me order by l.id desc limit 200
$$;

-- The conversation with one person. Opening it marks what they wrote as read.
create function public.dm_with(other uuid) returns jsonb language plpgsql security definer set search_path to '' as $$
declare me uuid := (select auth.uid()); p public.profiles; l jsonb;
begin
  if me is null then return null; end if;
  select jsonb_agg(jsonb_build_object('id', x.id, 'mine', x.sender = me, 'about', x.about, 'body', x.body, 'at', x.created_at) order by x.id) into l from (select * from public.direct where a = least(me, other) and b = greatest(me, other) order by id desc limit 300) x;
  if l is null and not private.may_write_to(other) then return null; end if;
  update public.direct set read = true where a = least(me, other) and b = greatest(me, other) and sender = other and not read;
  select * into p from public.profiles where id = other;
  return jsonb_build_object('name', p.name, 'line', private.line(p), 'can', private.may_write_to(other), 'blocked', exists (select 1 from private.direct_blocks where by = me and who = other), 'list', coalesce(l, '[]'));
end $$;

create function public.dm_block(other uuid, yes boolean) returns void language plpgsql security definer set search_path to '' as $$
begin
  if (select auth.uid()) is null then raise exception 'sign in'; end if;
  if yes then insert into private.direct_blocks (by, who) values ((select auth.uid()), other) on conflict do nothing;
  else delete from private.direct_blocks where by = (select auth.uid()) and who = other; end if;
end $$;

create function public.dm_unread() returns integer language sql stable security definer set search_path to '' as $$
  select count(*)::int from public.direct where (select auth.uid()) in (a, b) and sender <> (select auth.uid()) and not read
$$;

-- "sure" is true only for a teacher whose account was confirmed; anyone else is shown as what they say they are.
create function public.guide_checks(c text) returns jsonb language sql stable security definer set search_path to '' as $$
  select jsonb_build_object(
    'ok', coalesce((select jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'line', private.line(p), 'as_a', r.as_a, 'sure', p.role = 'teacher' and p.confirmed, 'me', p.id = (select auth.uid())) order by r.created_at) from public.guide_reviews r join public.profiles p on p.id = r.person where r.course = c and r.ok and not p.blocked), '[]'),
    'changes', (select count(*) from public.guide_reviews r where r.course = c and not r.ok),
    'mine', (select r.ok from public.guide_reviews r where r.course = c and r.person = (select auth.uid())))
  where (select auth.uid()) is not null
$$;

-- What somebody wants changed goes to the person who runs the app, as a message.
create function public.guide_check(c text, who_as text, yes boolean, words text default '') returns void language plpgsql security definer set search_path to '' as $$
declare me uuid := (select auth.uid()); boss uuid;
begin
  if me is null or not private.may_post() then raise exception 'not allowed' using errcode = '42501'; end if;
  if not yes and char_length(btrim(words)) < 3 then raise exception 'say what to change' using errcode = 'P0001'; end if;
  insert into public.guide_reviews (course, person, as_a, ok) values (c, me, who_as, yes)
    on conflict (course, person) do update set as_a = excluded.as_a, ok = excluded.ok, created_at = now();
  if not yes then
    select id into boss from public.profiles where admin and not blocked order by created_at limit 1;
    if boss is not null and boss <> me then
      if (select count(*) from public.direct where sender = me and created_at > now() - interval '1 hour') >= 60 then raise exception 'too many messages' using errcode = 'P0001'; end if;
      insert into public.direct (a, b, sender, about, body) values (least(me, boss), greatest(me, boss), me, 'Change in ' || c || ', from a ' || who_as, left(btrim(words), 1000));
    end if;
  end if;
end $$;

create function private.push_direct() returns trigger language plpgsql security definer set search_path to '' as $$
begin
  if exists (select 1 from public.push_subs where person = case when new.sender = new.a then new.b else new.a end) then perform private.push_out('direct', new.id::text, 0); end if;
  return null;
end $$;
create trigger push_direct after insert on public.direct for each row execute function private.push_direct();

alter function public.push_job(text, text, integer) rename to push_job_before_direct;
alter function public.push_job_before_direct(text, text, integer) set schema private;
create function public.push_job(what text, row_id text, page integer) returns jsonb language sql stable security definer set search_path to '' as $$
  select case when what = 'direct' then (select jsonb_build_object('title', 'Message from ' || coalesce(nullif(p.name, ''), 'someone'), 'body', coalesce(nullif(d.about, ''), 'Tap to read it'), 'url', '#chats/p.' || d.sender, 'tag', 'p.' || d.sender,
      'to', (select coalesce(jsonb_agg(jsonb_build_object('e', s.endpoint, 'k', s.p256dh, 'a', s.auth)), '[]') from public.push_subs s where s.person = case when d.sender = d.a then d.b else d.a end))
    from public.direct d join public.profiles p on p.id = d.sender where d.id::text = row_id)
  else private.push_job_before_direct(what, row_id, page) end
$$;
revoke all on function public.push_job(text, text, integer) from public, anon, authenticated;
grant execute on function public.push_job(text, text, integer) to service_role;

revoke all on function private.check_paper(), private.may_write_to(uuid), private.push_direct() from public, anon;
revoke all on function public.dm_send(uuid, text, text), public.dm_list(), public.dm_with(uuid), public.dm_block(uuid, boolean), public.dm_unread(), public.guide_checks(text), public.guide_check(text, text, boolean, text) from public, anon;
grant execute on function public.dm_send(uuid, text, text), public.dm_list(), public.dm_with(uuid), public.dm_block(uuid, boolean), public.dm_unread(), public.guide_checks(text), public.guide_check(text, text, boolean, text) to authenticated;
