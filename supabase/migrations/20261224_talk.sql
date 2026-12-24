-- Talk: one public feed for students, alumni and teachers. Words appear at once. Photos, reels and links wait until an admin
-- has seen that they are from Pantnagar. The tables are closed; everything goes through the functions below.

-- One layer over everything that others can read: words on this list hold a post back until an admin has looked at it.
-- Admins change the list inside the app. Nothing is thrown away because of a word: "rolling chair" only waits.
create table private.held_words (word text primary key check (char_length(word) between 2 and 40));
insert into private.held_words (word) select unnest(array['tansen', 'rolling', 'gutkha', 'gutka', 'khaini', 'tambaku', 'tobacco', 'cigarette', 'cigar', 'bidi', 'beedi', 'hookah', 'vape', 'ganja', 'charas', 'bhang', 'smack', 'heroin', 'cocaine', 'mdma', 'lsd', 'daru', 'daaru', 'sharab', 'whisky', 'whiskey', 'vodka', 'rum', 'beer', 'alcohol', 'liquor', 'pistol', 'porn', 'nude', 'escort', 'casino', 'betting', 'satta',
  'fuck', 'fucker', 'fucking', 'motherfucker', 'bitch', 'slut', 'whore', 'asshole', 'bastard', 'chutiya', 'chutiye', 'madarchod', 'behenchod', 'bhenchod', 'bhosdike', 'gandu', 'randi', 'lavda', 'lanja', 'lanjakodaka', 'तानसेन', 'तंबाकू', 'गुटखा', 'गांजा', 'चरस', 'दारू', 'शराब', 'చూతియా', 'మాదర్చోద్', 'తాన్సేన్', 'గంజా', 'గుట్కా', 'సిగరెట్', 'లంజ']);
create function private.squash(t text) returns text language sql immutable set search_path = '' as $$ select regexp_replace(t, '(.)\1+', '\1', 'g') $$;
create function private.unfit(t text) returns boolean language sql stable security definer set search_path = '' as $$
  with a as (select translate(lower(coalesce(t, '')), '013457@$!' || chr(8203) || chr(8204) || chr(8205), 'oieastasi') s),
    b as (select s || ' ' || regexp_replace(s, '(?<=(^|[^a-z])[a-z])[^a-z]+(?=[a-z]([^a-z]|$))', '', 'g') s from a),  -- also "t a n s e n" and "r.o.l.l.i.n.g"
    w as (select distinct x from b, regexp_split_to_table(b.s, '[[:space:]!-/:-@\[-`{-~।॥]+') x where x <> '')
  select exists (select 1 from w join private.held_words h on w.x = h.word or w.x = h.word || 's' or (char_length(h.word) >= 5 and private.squash(w.x) in (private.squash(h.word), private.squash(h.word || 's'))))
$$;
create function private.tell_admins() returns void language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.push_subs s join public.profiles p on p.id = s.person where p.admin) then perform private.push_out('look', 'x', 0); end if;
end $$;

create table public.talk (
  id uuid primary key default gen_random_uuid(),
  person uuid not null references public.profiles (id) on delete cascade,
  parent uuid references public.talk (id) on delete cascade,             -- a reply; replies have no replies of their own
  body text not null default '' check (char_length(body) <= 500),
  files text[] not null default '{}',                                    -- one to four photos, or a reel and its still picture
  link text not null default '',                                         -- a post on Instagram, YouTube or Facebook
  spot text not null default '' check (char_length(spot) <= 60),
  taken int check (taken between 1960 and 2100),
  ok boolean not null default true,
  hidden boolean not null default false,
  created_at timestamptz not null default now()
);
create index talk_new on public.talk (created_at desc) where parent is null;
create index talk_parent on public.talk (parent, created_at);
create index talk_person on public.talk (person, created_at desc);
create table public.talk_likes (post uuid not null references public.talk (id) on delete cascade, person uuid not null references public.profiles (id) on delete cascade, primary key (post, person));
create index talk_likes_person on public.talk_likes (person);
create table public.talk_reports (post uuid not null references public.talk (id) on delete cascade, person uuid not null references public.profiles (id) on delete cascade, primary key (post, person));
create index talk_reports_person on public.talk_reports (person);
alter table public.talk enable row level security;
alter table public.talk_likes enable row level security;
alter table public.talk_reports enable row level security;
revoke all on public.talk, public.talk_likes, public.talk_reports from public, anon, authenticated;

-- Can this person see this post? Waiting and hidden posts: only the writer and admins.
create function private.sees(t public.talk) returns boolean language sql stable security definer set search_path = '' as $$
  select (t.ok and not t.hidden) or t.person = (select auth.uid()) or private.is_admin()
$$;

-- tab: home (everything), all and alumni (discussions: words only), media (photos, reels, links), mine, waiting; or one post with its replies when `post` is given.
create function public.talk_list(tab text, before timestamptz default null, post uuid default null) returns table (
  id uuid, parent uuid, body text, files text[], link text, spot text, taken int, ok boolean, hidden boolean, created_at timestamptz,
  who uuid, name text, line text, icon text, role text, sure boolean, mine boolean, likes bigint, liked boolean, replies bigint
) language sql stable security definer set search_path = '' as $$
  select t.id, t.parent, t.body, t.files, t.link, t.spot, t.taken, t.ok, t.hidden, t.created_at,
    case when p.seen_as = 'public' or p.id = (select auth.uid()) then p.id end, p.name, private.line(p), p.icon, p.role, p.confirmed, p.id = (select auth.uid()),
    (select count(*) from public.talk_likes l where l.post = t.id), exists (select 1 from public.talk_likes l where l.post = t.id and l.person = (select auth.uid())),
    (select count(*) from public.talk r where r.parent = t.id and r.ok and not r.hidden)
  from public.talk t join public.profiles p on p.id = t.person
  where private.may_post() and not p.blocked and private.sees(t)
    and case when talk_list.post is not null then t.id = talk_list.post or t.parent = talk_list.post
      else (t.parent is null or tab = 'waiting') and (talk_list.before is null or t.created_at < talk_list.before) and case tab
        when 'alumni' then t.ok and not t.hidden and p.role in ('alumni', 'retired') and cardinality(t.files) = 0 and t.link = ''
        when 'all' then not t.hidden and cardinality(t.files) = 0 and t.link = ''
        when 'media' then not t.hidden and (t.ok or t.person = (select auth.uid())) and (cardinality(t.files) > 0 or t.link <> '')
        when 'mine' then t.person = (select auth.uid())
        when 'waiting' then private.is_admin() and (not t.ok or t.hidden)
        else t.ok and not t.hidden end end
  order by case when talk_list.post is not null then t.created_at end, t.created_at desc limit case when talk_list.post is not null then 300 else 20 end
$$;

create function public.talk_say(words text, pics text[], url text, place text, year int, reply_to uuid) returns uuid language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); n int := coalesce(cardinality(pics), 0); w text := btrim(coalesce(words, '')); u text := btrim(coalesce(url, '')); up public.talk; made uuid; f text;
begin
  if not private.may_post() then raise exception 'not allowed' using errcode = '42501'; end if;
  if (select count(*) from public.talk where person = me and created_at > now() - interval '1 day') >= 60 or (select count(*) from public.talk where person = me and created_at > now() - interval '1 minute') >= 6 then raise exception 'too many posts today' using errcode = 'P0001'; end if;
  if reply_to is not null then
    select * into up from public.talk where id = reply_to;
    if up.id is null or not up.ok or up.hidden then raise exception 'not found' using errcode = 'P0002'; end if;
    if w = '' or n > 0 or u <> '' then raise exception 'words only' using errcode = '22023'; end if;
    insert into public.talk (person, parent, body, ok) values (me, coalesce(up.parent, up.id), w, not private.unfit(w)) returning id into made;
    return made;
  end if;
  if w = '' and n = 0 and u = '' then raise exception 'empty' using errcode = '22023'; end if;
  if n > 0 then
    foreach f in array pics loop
      if split_part(f, '/', 1) <> me::text or f !~ '^[0-9a-f-]{36}/[0-9a-z]+\.(jpg|mp4|webm)$' then raise exception 'not allowed' using errcode = '42501'; end if;
    end loop;
    if not ((n <= 4 and not exists (select 1 from unnest(pics) x where x !~ '\.jpg$')) or (n = 2 and pics[1] ~ '\.(mp4|webm)$' and pics[2] ~ '\.jpg$')) then raise exception 'files' using errcode = '22023'; end if;
  end if;
  if u <> '' and (char_length(u) > 300 or u !~ '^https://(www\.|m\.)?(instagram\.com|youtube\.com|youtu\.be|facebook\.com|fb\.watch)/[^[:space:]<>"]+$') then raise exception 'link' using errcode = '22023'; end if;
  if (n > 0 or u <> '') and (char_length(btrim(coalesce(place, ''))) < 2 or year is null or year > extract(year from now())::int) then raise exception 'place and year' using errcode = '22023'; end if;
  insert into public.talk (person, body, files, link, spot, taken, ok)
    values (me, w, coalesce(pics, '{}'), u, case when n > 0 or u <> '' then btrim(place) else '' end, case when n > 0 or u <> '' then year end, (n = 0 and u = '' and not private.unfit(w)) or private.is_admin()) returning id into made;
  return made;
end $$;

create function public.talk_like(post uuid) returns boolean language plpgsql security definer set search_path = '' as $$
begin
  if not private.may_post() or not exists (select 1 from public.talk t where t.id = talk_like.post and t.ok and not t.hidden) then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.talk_likes l where l.post = talk_like.post and l.person = (select auth.uid());
  if found then return false; end if;
  insert into public.talk_likes (post, person) values (talk_like.post, (select auth.uid())) on conflict do nothing;
  return true;
end $$;

-- Three reports hide a post until an admin looks.
create function public.talk_report(post uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.may_post() then raise exception 'not allowed' using errcode = '42501'; end if;
  insert into public.talk_reports (post, person) values (talk_report.post, (select auth.uid())) on conflict do nothing;
  if (select count(*) from public.talk_reports r where r.post = talk_report.post) >= 3 then update public.talk t set hidden = true where t.id = talk_report.post; end if;
end $$;

-- Gives back the files, so the app can remove them too.
create function public.talk_drop(post uuid) returns text[] language plpgsql security definer set search_path = '' as $$
declare f text[];
begin
  delete from public.talk t where t.id = talk_drop.post and (t.person = (select auth.uid()) or private.is_admin()) returning t.files into f;
  if f is null then raise exception 'not allowed' using errcode = '42501'; end if;
  return f;
end $$;

create function public.talk_ok(post uuid) returns void language plpgsql security definer set search_path = '' as $$
begin
  if not private.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  delete from public.talk_reports r where r.post = talk_ok.post;
  update public.talk t set ok = true, hidden = false where t.id = talk_ok.post;
end $$;

-- Notifications: a reply goes to the writer, something waiting goes to the admins.
create function private.push_talk() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if not new.ok then perform private.tell_admins();
  elsif new.parent is not null and exists (select 1 from public.talk t join public.push_subs s on s.person = t.person where t.id = new.parent and t.person <> new.person) then perform private.push_out('reply', new.id::text, 0); end if;
  return null;
end $$;
create trigger push_talk after insert on public.talk for each row execute function private.push_talk();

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
    when 'reply' then (select jsonb_build_object('title', p.name || ' replied to you', 'body', left(r.body, 140), 'url', '#talk/' || r.parent, 'tag', r.parent,
        'to', (select coalesce(jsonb_agg(jsonb_build_object('e', s.endpoint, 'k', s.p256dh, 'a', s.auth)), '[]') from public.push_subs s where s.person = t.person))
      from public.talk r join public.talk t on t.id = r.parent join public.profiles p on p.id = r.person where r.id::text = row_id)
    when 'look' then (select jsonb_build_object('title', 'Something is waiting for you', 'body', 'A post, photo or offer has to be checked before others see it.', 'url', '#talk/waiting', 'tag', 'waiting',
        'to', (select coalesce(jsonb_agg(jsonb_build_object('e', s.endpoint, 'k', s.p256dh, 'a', s.auth)), '[]') from public.push_subs s join public.profiles a on a.id = s.person where a.admin)))
  end
$$;

-- The same layer over the market and the groups.
alter table public.offers add column held boolean not null default false;
alter table public.posts add column held boolean not null default false;
create function private.hold_offer() returns trigger language plpgsql security definer set search_path = '' as $$
declare bad boolean := private.unfit(new.title || ' ' || new.note || ' ' || new.place);
begin
  if bad and not (tg_op = 'UPDATE' and old.title = new.title and old.note = new.note and old.place = new.place) then
    new.hidden := true; new.held := true; perform private.tell_admins();
  elsif not bad and new.held then new.held := false; new.hidden := (select count(*) from public.reports r where r.offer = new.id) >= 3; end if;
  return new;
end $$;
create trigger hold_offer before insert or update of title, note, place on public.offers for each row execute function private.hold_offer();
create function private.hold_post() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if private.unfit(new.body) then new.hidden := true; new.held := true; perform private.tell_admins(); end if;
  return new;
end $$;
create trigger hold_post before insert on public.posts for each row execute function private.hold_post();
-- The name of a group and the words on a person's page are refused at once.
create function private.refuse_words() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'spaces' then if private.unfit(new.name || ' ' || new.about) then raise exception 'unfit words' using errcode = 'P0001'; end if;
  elsif private.unfit(new.about || ' ' || new.skills || ' ' || new.work) then raise exception 'unfit words' using errcode = 'P0001'; end if;
  return new;
end $$;
create trigger refuse_words before insert on public.spaces for each row execute function private.refuse_words();
create trigger refuse_words before update of about, skills, work on public.profiles for each row execute function private.refuse_words();
-- An offer always carries the name of the account that sells, also after the name is changed.
create function private.offer_names() returns trigger language plpgsql security definer set search_path = '' as $$
begin update public.offers set by_name = new.name where owner = new.id and by_name <> new.name; return null; end $$;
create trigger offer_names after update of name on public.profiles for each row when (old.name is distinct from new.name) execute function private.offer_names();
update public.offers o set by_name = p.name from public.profiles p where p.id = o.owner and o.by_name <> p.name;

-- For admins: what is held in the market and the groups, and what to do with it. Talk has its own list above.
create function public.held_list() returns table (kind text, id text, who text, line text, body text, photo text, why text, created_at timestamptz) language sql stable security definer set search_path = '' as $$
  select 'offer', o.id::text, p.name, private.line(p), concat_ws(E'\n', o.title, nullif(o.note, ''), nullif(o.place, '')), o.photo, case when o.held then 'words' else 'reports' end, o.created_at
    from public.offers o join public.profiles p on p.id = o.owner where private.is_admin() and o.hidden and (o.held or (select count(*) from public.reports r where r.offer = o.id) >= 3)
  union all
  select 'post', m.id::text, p.name, 'In the group ' || s.name, m.body, '', case when m.held then 'words' else 'reports' end, m.created_at
    from public.posts m join public.profiles p on p.id = m.author join public.spaces s on s.id = m.space where private.is_admin() and m.hidden and (m.held or (select count(*) from public.post_reports r where r.post = m.id) >= 3)
  order by 8 desc limit 100
$$;
-- what: keep, remove, or block (remove, and the person can no longer write anything). Gives back files of a talk post to take away.
create function public.held_decide(kind text, id text, what text) returns text[] language plpgsql security definer set search_path = '' as $$
declare them uuid; f text[] := '{}'; k text := held_decide.kind; i text := held_decide.id;
begin
  if not private.is_admin() or what not in ('keep', 'remove', 'block') then raise exception 'not allowed' using errcode = '42501'; end if;
  if k = 'offer' then
    update public.offers o set hidden = (what <> 'keep'), held = false where o.id::text = i returning o.owner into them; delete from public.reports r where r.offer::text = i;
  elsif k = 'post' then
    update public.posts m set hidden = (what <> 'keep'), held = false where m.id::text = i returning m.author into them; delete from public.post_reports r where r.post::text = i;
  elsif k = 'talk' and what = 'keep' then perform public.talk_ok(i::uuid); return f;
  elsif k = 'talk' then delete from public.talk t where t.id::text = i returning t.person, t.files into them, f; end if;
  if them is null then raise exception 'not found' using errcode = 'P0002'; end if;
  if what = 'block' then update public.profiles p set blocked = true where p.id = them and not p.admin; end if;
  return f;
end $$;
create function public.held_words() returns setof text language sql stable security definer set search_path = '' as $$ select word from private.held_words where private.is_admin() order by word $$;
create function public.held_word(w text, on_list boolean) returns void language plpgsql security definer set search_path = '' as $$
declare x text := btrim(lower(w));
begin
  if not private.is_admin() then raise exception 'not allowed' using errcode = '42501'; end if;
  if x ~ '[[:space:][:punct:]]' or char_length(x) not between 2 and 40 then raise exception 'one word' using errcode = '22023'; end if;
  if on_list then insert into private.held_words values (x) on conflict do nothing; else delete from private.held_words where word = x; end if;
end $$;
alter table private.held_words enable row level security;
revoke all on private.held_words from public, anon, authenticated;
revoke all on function private.squash(text), private.unfit(text), private.tell_admins(), private.hold_offer(), private.hold_post(), private.refuse_words(), private.offer_names() from public, anon, authenticated;
revoke all on function public.held_list(), public.held_decide(text, text, text), public.held_words(), public.held_word(text, boolean) from public, anon;
grant execute on function public.held_list(), public.held_decide(text, text, text), public.held_words(), public.held_word(text, boolean) to authenticated;

revoke all on function private.sees(public.talk), private.push_talk() from public, anon, authenticated;
revoke all on function public.talk_list(text, timestamptz, uuid), public.talk_say(text, text[], text, text, int, uuid), public.talk_like(uuid), public.talk_report(uuid), public.talk_drop(uuid), public.talk_ok(uuid) from public, anon;
grant execute on function public.talk_list(text, timestamptz, uuid), public.talk_say(text, text[], text, text, int, uuid), public.talk_like(uuid), public.talk_report(uuid), public.talk_drop(uuid), public.talk_ok(uuid) to authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('talk', 'talk', true, 20000000, array['image/jpeg', 'video/mp4', 'video/webm']);
create policy "add own talk files" on storage.objects for insert to authenticated with check (bucket_id = 'talk' and (storage.foldername(name))[1] = (select auth.uid())::text and private.may_post());
create policy "see own talk files" on storage.objects for select to authenticated using (bucket_id = 'talk' and ((storage.foldername(name))[1] = (select auth.uid())::text or private.is_admin()));
create policy "delete own talk files" on storage.objects for delete to authenticated using (bucket_id = 'talk' and ((storage.foldername(name))[1] = (select auth.uid())::text or private.is_admin()));
