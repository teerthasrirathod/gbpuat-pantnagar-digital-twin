-- Hostel groups, societies, groups that let people in one by one, and faces next to names.
alter table public.spaces drop constraint if exists spaces_kind_check, drop constraint if exists spaces_purpose_check;
alter table public.spaces
  add constraint spaces_kind_check check (kind in ('campus', 'class', 'batch', 'department', 'college', 'alumni', 'teachers', 'retired', 'staff', 'made', 'hostel')),
  add constraint spaces_purpose_check check (purpose in ('', 'study', 'project', 'research', 'help', 'society', 'friends', 'sport')),
  add column gate boolean not null default false;   -- somebody inside has to let a person in
create table public.space_asks (space uuid not null references public.spaces(id) on delete cascade, person uuid not null references public.profiles(id) on delete cascade, created_at timestamptz not null default now(), primary key (space, person));
create index space_asks_person on public.space_asks (person);
alter table public.space_asks enable row level security;   -- no policy: only the functions below read and write it
revoke all on public.space_asks from anon, authenticated;

insert into public.spaces (key, kind, name, gate)
select 'hostel:' || k, 'hostel', n, g from (values
  ('gandhi','Gandhi Bhawan',true),('subhash','Subhash Bhawan',true),('sarojini','Sarojini Bhawan',true),('kasturba','Kasturba Bhawan',true),('ambedkar','Ambedkar Bhawan',true),('saraswati','Saraswati Bhawan',true),
  ('mandakini-1','Mandakini Bhawan I',true),('mandakini-2','Mandakini Bhawan II',true),('yamunotri','Yamunotri Bhawan',true),('gangotri','Gangotri Bhawan',true),('golden-jubilee','Golden Jubilee Bhawan',true),('acharya','Acharya Bhawan',true),
  ('chitranjan-1','Chitranjan Bhawan I',false),('chitranjan-2','Chitranjan Bhawan II',false),('nehru','Nehru Bhawan',false),('pant','Pant Bhawan',false),('shastri','Shastri Bhawan',false),('vivekanand','Vivekanand Bhawan',false),
  ('vishvesharya','Vishvesharya Bhawan',false),('silver-jubilee','Silver Jubilee Bhawan',false),('patel','Patel Bhawan',false),('tagore','Tagore Bhawan',false),('shivalik','Shivalik Bhawan',false),('meenakshi','Meenakshi Bhawan',false),
  ('bipin-rawat','General Bipin Singh Rawat Bhawan',false)) v(k, n, g) on conflict (key) do nothing;
insert into public.spaces (key, kind, name, purpose, about)
select 'society:' || k, 'made', n, 'society', a from (values
  ('veterinary','Veterinary Society','Culture, literature and sports, College of Veterinary and Animal Sciences.'),
  ('kaizen-vet','Kaizen Vet Society','Speaking, writing and interviews.'),
  ('cbsh','CBSH Society','College of Basic Sciences and Humanities.'),
  ('agriculture','Agriculture Society','College of Agriculture.'),
  ('engineering','Engineering and Technology Society','College of Technology.'),
  ('robotics','The Robotics Club','Robots, code and competitions.'),
  ('media-cabm','Media Cell, CABM','College of Agribusiness Management.'),
  ('ncc-air','NCC Air Wing','Cadets of the air squadron.'),
  ('nss','NSS','National Service Scheme volunteers.')) v(k, n, a) on conflict (key) do nothing;

-- As before; a hostel group is also one that a person joins, so changing your studies does not take you out of it.
create or replace function private.stays(k text) returns boolean language sql immutable set search_path = '' as $$ select k in ('made', 'hostel') $$;
do $$ declare d text; begin
  select pg_get_functiondef('private.place()'::regprocedure) into d;
  if position('x.kind <> ''made''' in d) = 0 then raise exception 'place() is not as expected'; end if;
  execute replace(d, 'x.kind <> ''made''', 'not private.stays(x.kind)');
end $$;

-- Who may let people in: the one who started the group; in a hostel, anybody inside; and in a hostel or a society without an owner, the people who run the app.
create function private.may_let(s uuid) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.spaces x where x.id = s and x.gate and (x.owner = (select auth.uid()) or (x.kind = 'hostel' and (private.in_space(s) or private.is_admin())) or (x.owner is null and private.is_admin())))
$$;

create function public.open_groups() returns table (id uuid, key text, kind text, name text, purpose text, about text, people bigint, joined boolean, asked boolean, mine boolean, gate boolean, by_name text)
language sql stable security definer set search_path = '' as $$
  select s.id, case when s.key like 'made:%' then '' else s.key end, s.kind, s.name, s.purpose, s.about, (select count(*) from public.space_members m where m.space = s.id),
    exists (select 1 from public.space_members m where m.space = s.id and m.person = (select auth.uid())), exists (select 1 from public.space_asks a where a.space = s.id and a.person = (select auth.uid())),
    coalesce(s.owner = (select auth.uid()), false), s.gate, coalesce(p.name, '')
  from public.spaces s left join public.profiles p on p.id = s.owner
  where private.stays(s.kind) and private.may_post() order by 7 desc, s.created_at desc limit 500
$$;

drop function public.join_group(uuid);
create function public.join_group(s uuid) returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); x public.spaces;
begin
  select * into x from public.spaces where id = s;
  if not private.may_post() or x.id is null or not private.stays(x.kind) then raise exception 'not allowed' using errcode = '42501'; end if;
  if exists (select 1 from public.space_members where space = s and person = me) then return 'in'; end if;
  if x.kind = 'hostel' then
    if not exists (select 1 from public.profiles where id = me and role = 'student') then raise exception 'students only' using errcode = 'P0001'; end if;
    delete from public.space_asks a using public.spaces h where h.id = a.space and h.kind = 'hostel' and a.person = me and a.space <> s;
    if not x.gate then delete from public.space_members m using public.spaces h where h.id = m.space and h.kind = 'hostel' and m.person = me; end if;
  end if;
  if x.gate then
    if (select count(*) from public.space_asks where person = me) >= 10 then raise exception 'too many asks' using errcode = 'P0001'; end if;
    insert into public.space_asks (space, person) values (s, me) on conflict do nothing; return 'asked';
  end if;
  insert into public.space_members (space, person) values (s, me) on conflict do nothing; return 'in';
end $$;

create function public.group_asks() returns table (space uuid, group_name text, person uuid, name text, line text, icon text) language sql stable security definer set search_path = '' as $$
  select a.space, s.name, p.id, p.name, private.line(p), p.icon from public.space_asks a join public.spaces s on s.id = a.space join public.profiles p on p.id = a.person
  where not p.blocked and private.may_let(a.space) order by a.created_at limit 200
$$;
create function public.group_let(s uuid, who uuid, yes boolean) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.may_let(s) or not private.may_post() then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.space_asks where space = s and person = who; if not found then return; end if;
  if yes then
    if (select kind from public.spaces where id = s) = 'hostel' then delete from public.space_members m using public.spaces h where h.id = m.space and h.kind = 'hostel' and m.person = who; end if;
    insert into public.space_members (space, person) values (s, who) on conflict do nothing;
  end if;
end $$;
create or replace function public.leave_group(s uuid) returns void language sql security definer set search_path = '' as $$
  with gone as (delete from public.space_asks where space = s and person = (select auth.uid()))
  delete from public.space_members m using public.spaces x where x.id = m.space and private.stays(x.kind) and m.space = s and m.person = (select auth.uid())
$$;

drop function public.start_group(text, text, text);
create function public.start_group(title text, why text, about_it text, closed boolean default false) returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); s uuid; t text := btrim(regexp_replace(title, '\s+', ' ', 'g'));
begin
  if not private.may_post() then raise exception 'not allowed' using errcode = '42501'; end if;
  if char_length(t) not between 3 and 60 or why not in ('study', 'project', 'research', 'help', 'society', 'friends', 'sport') then raise exception 'not valid' using errcode = '22023'; end if;
  if (select count(*) from public.spaces where owner = me and created_at > now() - interval '1 day') >= 5 then raise exception 'too many groups' using errcode = 'P0001'; end if;
  insert into public.spaces (key, kind, name, purpose, about, owner, gate) values ('made:' || gen_random_uuid(), 'made', t, why, left(btrim(about_it), 240), me, coalesce(closed, false)) returning id into s;
  insert into public.space_members (space, person) values (s, me);
  return s;
end $$;

-- The pictures of people whose name I can already see: public people, those who wrote in a group of mine, those I write with, and sellers.
create function public.faces(who uuid[]) returns table (id uuid, icon text) language sql stable security definer set search_path = '' as $$
  select p.id, p.icon from public.profiles p, (select (select auth.uid()) id) me
  where private.may_post() and p.id = any (who[1:200]) and p.icon <> '' and p.ready and not p.blocked and (p.id = me.id or p.seen_as = 'public'
    or exists (select 1 from public.posts q join public.space_members m on m.space = q.space and m.person = me.id where q.author = p.id and not q.hidden)
    or exists (select 1 from public.direct d where d.a = least(p.id, me.id) and d.b = greatest(p.id, me.id))
    or exists (select 1 from public.messages g where (g.buyer = p.id and g.seller = me.id) or (g.seller = p.id and g.buyer = me.id))
    or exists (select 1 from public.offers o where o.owner = p.id and o.open and not o.hidden))
$$;

revoke all on function private.stays(text), private.may_let(uuid) from public, anon, authenticated;
revoke all on function public.open_groups(), public.join_group(uuid), public.group_asks(), public.group_let(uuid, uuid, boolean), public.start_group(text, text, text, boolean), public.faces(uuid[]) from public, anon;
grant execute on function public.open_groups(), public.join_group(uuid), public.group_asks(), public.group_let(uuid, uuid, boolean), public.start_group(text, text, text, boolean), public.faces(uuid[]) to authenticated;
