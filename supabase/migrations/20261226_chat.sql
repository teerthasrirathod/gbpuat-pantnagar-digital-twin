-- Messages the way people know them: sent, delivered, seen, with times; replies, reactions, photos, editing, taking back, and groups that show who has seen what.
-- A conversation has one name (key): 'p.<person>' two people, '<offer>.<buyer>' about an offer, 'g.<group>' a group.
do $$ declare t text; begin
  foreach t in array array['direct', 'messages', 'posts'] loop
    execute format('alter table public.%I add column reply bigint, add column photo text not null default '''' check (photo = '''' or photo ~ ''^[0-9a-f-]{36}/[0-9a-z]{1,40}\.jpg$''), add column edited_at timestamptz, add column gone_at timestamptz, add column nonce uuid', t);
    execute format('create unique index %I on public.%I (nonce) where nonce is not null', t || '_nonce', t);
    execute format('create index %I on public.%I (photo) where photo <> ''''', t || '_photo', t);
  end loop;
  foreach t in array array['direct', 'messages'] loop execute format('alter table public.%I add column got_at timestamptz, add column seen_at timestamptz, add column tick text not null default substr(replace(gen_random_uuid()::text, ''-'', ''''), 1, 9)', t); execute format('create index %I on public.%I (tick) where got_at is null', t || '_tick', t); end loop;
end $$;
create index if not exists direct_pair_id on public.direct (a, b, id desc); create index if not exists direct_b_id on public.direct (b, id desc); create index if not exists messages_talk_id on public.messages (offer, buyer, id desc); create index if not exists posts_space_id on public.posts (space, id desc);
alter table public.messages drop constraint messages_body_check; alter table public.messages add constraint messages_body_check check (char_length(btrim(body)) between 1 and 1000);
alter table public.space_members add column got bigint not null default 0, add column seen bigint not null default 0, add column pushed bigint not null default 0, add column muted boolean;
-- What everybody had before today counts as seen, so that nobody opens the app to a wall of old numbers.
update public.space_members m set got = x.n, seen = x.n, pushed = x.n from (select space, max(id) n from public.posts group by space) x where x.space = m.space;
create table public.room_marks (space uuid not null references public.spaces(id) on delete cascade, person uuid not null references public.profiles(id) on delete cascade, upto bigint not null, seen boolean not null, at timestamptz not null default now(), primary key (space, person, seen, upto));
create index room_marks_person on public.room_marks (person);
create table public.reacts (kind text not null check (kind in ('p', 'o', 'g')), msg bigint not null, person uuid not null references public.profiles(id) on delete cascade, emoji text not null check (emoji in ('👍', '❤️', '😂', '😮', '😢', '🙏')), primary key (kind, msg, person));
create index reacts_person on public.reacts (person);
alter table public.room_marks enable row level security; alter table public.reacts enable row level security; revoke all on public.room_marks, public.reacts from anon, authenticated;   -- functions only
alter table public.profiles add column ticks boolean not null default true, add column lastseen boolean not null default true, add column here_at timestamptz;
-- One secret name for each conversation and person: the live line only says "something changed" or "is typing", never what was written.
create table private.lines (key text primary key, secret text not null default replace(gen_random_uuid()::text, '-', ''));
alter table private.lines enable row level security; revoke all on private.lines from public, anon, authenticated;
create function private.line(k text) returns text language plpgsql security definer set search_path = '' as $$ declare s text; begin select secret into s from private.lines where key = k; if s is null then insert into private.lines (key) values (k) on conflict (key) do update set key = excluded.key returning secret into s; end if; return s; end $$;
create function private.poke(k text) returns void language plpgsql security definer set search_path = '' as $$ begin perform realtime.send('{}'::jsonb, 'new', 'c-' || private.line(k), false); exception when others then raise warning 'poke: %', sqlerrm; end $$;

-- What a key means for me. ok = I am one of the people in it.
create function private.talk_of(k text) returns table (kind text, x uuid, y uuid, other uuid, room text) language plpgsql stable security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); u constant text := '[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}'; o uuid; b uuid; s uuid;
begin
  if me is null then return; end if;
  if k ~ ('^p\.' || u || '$') then o := substr(k, 3)::uuid; if o = me then return; end if; return query select 'p', least(me, o), greatest(me, o), o, 'p.' || least(me, o) || '.' || greatest(me, o);
  elsif k ~ ('^g\.' || u || '$') then s := substr(k, 3)::uuid; if private.in_space(s) then return query select 'g', s, null::uuid, null::uuid, k; end if;
  elsif k ~ ('^' || u || '\.' || u || '$') then o := split_part(k, '.', 1)::uuid; b := split_part(k, '.', 2)::uuid; select owner into s from public.offers where id = o;
    if s is null or me not in (s, b) then return; end if; return query select 'o', o, b, case when me = b then s else b end, k;
  end if;
end $$;
create function private.room_lines(kd text, p uuid, q uuid, before bigint, n integer) returns table (id bigint, who uuid, body text, about text, photo text, reply bigint, edited_at timestamptz, gone_at timestamptz, hidden boolean, held boolean, at timestamptz, got_at timestamptz, seen_at timestamptz, read boolean) language plpgsql stable security definer set search_path = '' as $$
begin
  if kd = 'p' then return query select d.id, d.sender, d.body, d.about, d.photo, d.reply, d.edited_at, d.gone_at, false, false, d.created_at, d.got_at, d.seen_at, d.read from public.direct d where d.a = p and d.b = q and (before is null or d.id < before) order by d.id desc limit n;
  elsif kd = 'o' then return query select d.id, d.sender, d.body, '', d.photo, d.reply, d.edited_at, d.gone_at, false, false, d.created_at, d.got_at, d.seen_at, d.read from public.messages d where d.offer = p and d.buyer = q and (before is null or d.id < before) order by d.id desc limit n;
  else return query select d.id, d.author, d.body, '', d.photo, d.reply, d.edited_at, d.gone_at, d.hidden, d.held, d.created_at, null::timestamptz, null::timestamptz, false from public.posts d where d.space = p and (not d.hidden or d.author = (select auth.uid())) and (before is null or d.id < before) order by d.id desc limit n; end if;
end $$;

-- Delivered: my app has fetched it. Seen: I had the conversation open.
create function private.got_all(me uuid) returns void language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  for r in update public.direct d set got_at = now() where me in (d.a, d.b) and d.sender <> me and d.got_at is null returning d.a, d.b loop perform private.poke('p.' || r.a || '.' || r.b); end loop;
  for r in update public.messages m set got_at = now() where me in (m.buyer, m.seller) and m.sender <> me and m.got_at is null returning m.offer, m.buyer loop perform private.poke(r.offer || '.' || r.buyer); end loop;
  with n as (select m.space, max(q.id) id from public.space_members m join public.posts q on q.space = m.space and q.id > m.got and not q.hidden where m.person = me group by m.space),
    u as (update public.space_members m set got = n.id from n where m.space = n.space and m.person = me returning m.space, m.got)
  insert into public.room_marks (space, person, upto, seen) select space, me, got, false from u on conflict do nothing;
  update public.profiles set here_at = now() where id = me and (here_at is null or here_at < now() - interval '20 seconds');
end $$;
create function private.see(kd text, p uuid, q uuid, me uuid, rm text) returns void language plpgsql security definer set search_path = '' as $$
declare n bigint; hit integer := 0;
begin
  if kd = 'p' then update public.direct set read = true, seen_at = now(), got_at = coalesce(got_at, now()) where a = p and b = q and sender <> me and not read; get diagnostics hit = row_count;
  elsif kd = 'o' then update public.messages set read = true, seen_at = now(), got_at = coalesce(got_at, now()) where offer = p and buyer = q and sender <> me and not read; get diagnostics hit = row_count;
  else select max(id) into n from public.posts where space = p and not hidden; update public.space_members set seen = n, got = greatest(got, n) where space = p and person = me and seen < n; get diagnostics hit = row_count; if hit > 0 then insert into public.room_marks (space, person, upto, seen) values (p, me, n, true) on conflict do nothing; end if; end if;
  if hit > 0 then perform private.poke(rm); end if;
end $$;
-- Phones with an older copy of the app only set `read`.
create function private.read_time() returns trigger language plpgsql security definer set search_path = '' as $$ begin if new.read and not old.read then new.seen_at := coalesce(new.seen_at, now()); new.got_at := coalesce(new.got_at, new.seen_at); end if; return new; end $$;
create trigger read_time before update of read on public.direct for each row execute function private.read_time(); create trigger read_time before update of read on public.messages for each row execute function private.read_time();

-- A conversation. `old` is the mark of what the phone already has: when nothing changed, only the mark comes back.
create function public.chat_open(k text, looking boolean default true, before bigint default null, old text default '') returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); c record; mine public.profiles; p public.profiles; l jsonb; h jsonb; show boolean := true; rev text; members bigint := 0; new_from bigint; talked boolean := false; can boolean := true;
begin
  select * into c from private.talk_of(k); if c.kind is null then return null; end if;
  select * into mine from public.profiles where id = me; if c.other is not null then select * into p from public.profiles where id = c.other; show := mine.ticks and coalesce(p.ticks, false); end if;
  if c.kind = 'p' then can := private.may_write_to(c.other); if not can and not exists (select 1 from public.direct where a = c.x and b = c.y) then return null; end if; end if;
  if c.kind = 'g' then select seen into new_from from public.space_members where space = c.x and person = me; select count(*) - 1 into members from public.space_members where space = c.x;
  else select min(r.id) - 1 into new_from from private.room_lines(c.kind, c.x, c.y, null, 200) r where r.who <> me and not r.read; end if;
  if before is null then perform private.got_all(me); if looking then perform private.see(c.kind, c.x, c.y, me, c.room); end if; end if;
  select coalesce(jsonb_agg(jsonb_strip_nulls(jsonb_build_object('id', r.id, 'who', r.who, 'mine', r.who = me, 'name', case when c.kind = 'g' and r.who <> me then w.name end, 'ok', case when c.kind = 'g' and w.confirmed then true end, 'body', case when r.gone_at is null then r.body else '' end, 'about', nullif(r.about, ''), 'photo', case when r.gone_at is null then nullif(r.photo, '') end,
      'gone', case when r.gone_at is not null then true end, 'edited', case when r.edited_at is not null and r.gone_at is null then true end, 'hidden', case when r.hidden then true end, 'at', r.at,
      'got', case when r.who = me and c.kind <> 'g' then r.got_at is not null or r.read when r.who = me then members > 0 and (select count(*) from public.space_members m where m.space = c.x and m.person <> me and m.got >= r.id) >= members end,
      'seen', case when r.who = me and c.kind <> 'g' then show and r.read when r.who = me then members > 0 and (select count(*) from public.space_members m where m.space = c.x and m.person <> me and m.seen >= r.id) >= members end,
      'reply', case when r.reply is not null and r.gone_at is null then (select jsonb_build_object('id', t.id, 'name', case when t.who = me then 'You' else coalesce(tp.name, '') end, 'body', case when t.gone_at is not null then 'Message taken back' else left(t.body, 120) end) from (select d.id, d.sender who, d.body, d.gone_at from public.direct d where c.kind = 'p' and d.id = r.reply and d.a = c.x and d.b = c.y union all select d.id, d.sender, d.body, d.gone_at from public.messages d where c.kind = 'o' and d.id = r.reply and d.offer = c.x and d.buyer = c.y union all select d.id, d.author, d.body, d.gone_at from public.posts d where c.kind = 'g' and d.id = r.reply and d.space = c.x and not d.hidden) t left join public.profiles tp on tp.id = t.who) end,
      'reacts', (select jsonb_agg(jsonb_build_object('e', z.emoji, 'n', z.n, 'me', z.me) order by z.n desc, z.emoji) from (select emoji, count(*) n, bool_or(person = me) me from public.reacts where kind = c.kind and msg = r.id group by emoji) z))) order by r.id), '[]') into l
    from private.room_lines(c.kind, c.x, c.y, before, 60) r left join public.profiles w on w.id = r.who;
  if before is not null then return jsonb_build_object('list', l); end if;
  if c.other is not null then talked := exists (select 1 from private.room_lines(c.kind, c.x, c.y, null, 200) r where r.who = me) and exists (select 1 from private.room_lines(c.kind, c.x, c.y, null, 200) r where r.who <> me); end if;
  h := jsonb_strip_nulls(jsonb_build_object('kind', c.kind, 'other', c.other, 'name', p.name, 'line', case when p.id is not null then private.line(p) end, 'icon', nullif(p.icon, ''), 'can', can, 'blocked', exists (select 1 from private.direct_blocks where by = me and who = c.other), 'members', case when c.kind = 'g' then members + 1 end, 'live', private.line(c.room), 'from', new_from,
    'here', case when talked and mine.lastseen and p.lastseen and p.here_at is not null then case when p.here_at > now() - interval '45 seconds' then 'now' else to_char(date_trunc('minute', p.here_at) at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"') end end));
  rev := md5(l::text || (h - 'from')::text); if rev = old then return jsonb_build_object('rev', rev); end if;
  return h || jsonb_build_object('list', l, 'rev', rev);
end $$;

create function public.chat_send(k text, words text, reply_to bigint default null, pic text default '', once uuid default null) returns bigint language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); c record; w text := left(btrim(coalesce(words, '')), 1000); f text := coalesce(pic, ''); n bigint;
begin
  select * into c from private.talk_of(k); if c.kind is null or not private.may_post() then raise exception 'not allowed' using errcode = '42501'; end if;
  if f <> '' and split_part(f, '/', 1) <> me::text then raise exception 'not allowed' using errcode = '42501'; end if;
  if w = '' then if f = '' then raise exception 'empty' using errcode = '22023'; end if; w := 'Photo'; end if;
  if once is not null then
    select id into n from (select id from public.direct where nonce = once and sender = me union all select id from public.messages where nonce = once and sender = me union all select id from public.posts where nonce = once and author = me) z limit 1; if n is not null then return n; end if;
  end if;
  if c.kind = 'p' then n := public.dm_send(c.other, w, ''); update public.direct set reply = reply_to, photo = f, nonce = once where id = n;
  elsif c.kind = 'o' then insert into public.messages (offer, buyer, sender, body, reply, photo, nonce) values (c.x, c.y, me, w, reply_to, f, once) returning id into n;
  else insert into public.posts (space, author, body, reply, photo, nonce) values (c.x, me, w, reply_to, f, once) returning id into n; update public.space_members set seen = greatest(seen, n), got = greatest(got, n) where space = c.x and person = me; end if;
  perform private.poke(c.room); return n;
end $$;
-- Mine, and not too old: 15 minutes to change, 2 days to take back.
create function public.chat_edit(k text, msg bigint, words text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); c record; w text := left(btrim(coalesce(words, '')), 1000); hit integer := 0;
begin
  select * into c from private.talk_of(k); if c.kind is null or not private.may_post() or w = '' then raise exception 'not allowed' using errcode = '42501'; end if;
  if c.kind = 'p' then update public.direct set body = w, edited_at = now() where id = msg and a = c.x and b = c.y and sender = me and gone_at is null and created_at > now() - interval '15 minutes';
  elsif c.kind = 'o' then update public.messages set body = w, edited_at = now() where id = msg and offer = c.x and buyer = c.y and sender = me and gone_at is null and created_at > now() - interval '15 minutes';
  else update public.posts set body = w, edited_at = now(), hidden = hidden or private.unfit(w), held = held or private.unfit(w) where id = msg and space = c.x and author = me and gone_at is null and created_at > now() - interval '15 minutes'; end if;
  get diagnostics hit = row_count; if hit = 0 then raise exception 'too late' using errcode = 'P0001'; end if; perform private.poke(c.room);
end $$;
create function public.chat_undo(k text, msg bigint) returns text language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); c record; f text;
begin
  select * into c from private.talk_of(k); if c.kind is null then raise exception 'not allowed' using errcode = '42501'; end if;
  if c.kind = 'p' then select photo into f from public.direct where id = msg and a = c.x and b = c.y and sender = me and gone_at is null and created_at > now() - interval '2 days'; if found then update public.direct set body = '-', photo = '', gone_at = now() where id = msg; end if;
  elsif c.kind = 'o' then select photo into f from public.messages where id = msg and offer = c.x and buyer = c.y and sender = me and gone_at is null and created_at > now() - interval '2 days'; if found then update public.messages set body = '-', photo = '', gone_at = now() where id = msg; end if;
  else select photo into f from public.posts where id = msg and space = c.x and author = me and gone_at is null and created_at > now() - interval '2 days'; if found then update public.posts set body = '-', photo = '', gone_at = now() where id = msg; end if; end if;
  if f is null then raise exception 'too late' using errcode = 'P0001'; end if; delete from public.reacts where kind = c.kind and reacts.msg = chat_undo.msg; perform private.poke(c.room); return f;
end $$;
create function public.chat_react(k text, msg bigint, face text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); c record; gone boolean;
begin
  select * into c from private.talk_of(k); if c.kind is null or not private.may_post() then raise exception 'not allowed' using errcode = '42501'; end if;
  if not exists (select 1 from public.direct d where c.kind = 'p' and d.id = msg and d.a = c.x and d.b = c.y and d.gone_at is null union all select 1 from public.messages d where c.kind = 'o' and d.id = msg and d.offer = c.x and d.buyer = c.y and d.gone_at is null union all select 1 from public.posts d where c.kind = 'g' and d.id = msg and d.space = c.x and not d.hidden and d.gone_at is null) then raise exception 'not found' using errcode = 'P0002'; end if;
  if c.kind = 'p' and not private.may_write_to(c.other) then raise exception 'cannot write to this person' using errcode = 'P0001'; end if;
  delete from public.reacts r where r.kind = c.kind and r.msg = chat_react.msg and r.person = me and r.emoji = face; gone := found;
  if not gone then insert into public.reacts (kind, msg, person, emoji) values (c.kind, chat_react.msg, me, face) on conflict on constraint reacts_pkey do update set emoji = excluded.emoji; end if; perform private.poke(c.room);
end $$;
-- Times of one message of mine; in a group, who has it and who has seen it.
create function public.chat_info(k text, msg bigint) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); c record; r record; mine boolean; t boolean;
begin
  select * into c from private.talk_of(k); if c.kind is null then return null; end if; select ticks into t from public.profiles where id = me;
  if c.kind = 'g' then
    select id, author, created_at, edited_at into r from public.posts where id = msg and space = c.x and author = me; if r.id is null then return null; end if;
    return jsonb_build_object('sent', r.created_at, 'edited', r.edited_at, 'people', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'name', p.name, 'icon', p.icon, 'got', case when m.got >= msg then coalesce((select min(z.at) from public.room_marks z where z.space = c.x and z.person = p.id and z.upto >= msg)::text, '-') end, 'seen', case when t and p.ticks and m.seen >= msg then coalesce((select min(z.at) from public.room_marks z where z.space = c.x and z.person = p.id and z.seen and z.upto >= msg)::text, '-') end) order by m.seen desc, m.got desc, p.name), '[]')
      from public.space_members m join public.profiles p on p.id = m.person where m.space = c.x and m.person <> me));
  end if;
  select d.id, d.created_at, d.edited_at, d.got_at, d.seen_at, d.read into r from (select * from (select id, sender, created_at, edited_at, got_at, seen_at, read from public.direct where c.kind = 'p' and a = c.x and b = c.y and id = msg) q1 union all select id, sender, created_at, edited_at, got_at, seen_at, read from public.messages where c.kind = 'o' and offer = c.x and buyer = c.y and id = msg) d where d.sender = me; if r.id is null then return null; end if;
  t := t and (select ticks from public.profiles where id = c.other);
  return jsonb_build_object('sent', r.created_at, 'edited', r.edited_at, 'got', coalesce(r.got_at::text, case when r.read then '-' end), 'seen', case when t and r.read then coalesce(r.seen_at::text, '-') end, 'hidden', not t);
end $$;

-- Everything in one list, the newest first.
create function public.chat_list() returns table (key text, kind text, name text, title text, other uuid, icon text, last_id bigint, body text, photo boolean, gone boolean, mine boolean, by_name text, got boolean, seen boolean, at timestamptz, unread integer, muted boolean, space_kind text, purpose text) language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); t boolean;
begin
  if me is null then return; end if; perform private.got_all(me); select p.ticks into t from public.profiles p where p.id = me;
  return query
  with d as (select distinct on (q.o) q.* from (select x.*, case when x.a = me then x.b else x.a end o from public.direct x where me in (x.a, x.b)) q order by q.o, q.id desc),
    m as (select distinct on (x.offer, x.buyer) x.* from public.messages x where me in (x.buyer, x.seller) order by x.offer, x.buyer, x.id desc)
  select 'p.' || d.o, 'p', p.name, private.line(p), d.o, p.icon, d.id, left(d.body, 140), d.photo <> '', d.gone_at is not null, d.sender = me, '', d.got_at is not null or d.read, t and p.ticks and d.read, d.created_at, (select count(*)::int from public.direct u where u.a = d.a and u.b = d.b and u.sender = d.o and not u.read), false, '', '' from d join public.profiles p on p.id = d.o
  union all select m.offer || '.' || m.buyer, 'o', p.name, o.title, p.id, p.icon, m.id, left(m.body, 140), m.photo <> '', m.gone_at is not null, m.sender = me, '', m.got_at is not null or m.read, t and p.ticks and m.read, m.created_at, (select count(*)::int from public.messages u where u.offer = m.offer and u.buyer = m.buyer and u.sender <> me and not u.read), false, '', '' from m join public.offers o on o.id = m.offer join public.profiles p on p.id = case when m.buyer = me then m.seller else m.buyer end
  union all select 'g.' || s.id, 'g', s.name, '', null::uuid, '', q.id, left(q.body, 140), q.photo <> '', q.gone_at is not null, q.author = me, q.by_name, false, false, q.created_at, (select count(*)::int from public.posts u where u.space = s.id and u.id > g.seen and u.author <> me and not u.hidden), coalesce(g.muted, s.kind in ('campus', 'college', 'department', 'alumni')), s.kind, s.purpose
    from public.space_members g join public.spaces s on s.id = g.space join lateral (select * from public.posts u where u.space = s.id and not u.hidden order by u.id desc limit 1) q on true where g.person = me
  order by 15 desc limit 300;
end $$;
-- The number on the tab; also says that my phone has everything now.
create function public.chat_unread() returns jsonb language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if me is null then return null; end if; perform private.got_all(me);
  return jsonb_build_object('n', (select count(*) from public.direct where me in (a, b) and sender <> me and not read) + (select count(*) from public.messages where me in (buyer, seller) and sender <> me and not read)
    + (select count(*) from public.space_members g join public.spaces s on s.id = g.space where g.person = me and not coalesce(g.muted, s.kind in ('campus', 'college', 'department', 'alumni')) and exists (select 1 from public.posts q where q.space = g.space and q.id > g.seen and q.author <> me and not q.hidden)), 'live', private.line('u.' || me));
end $$;
create function public.chat_mute(k text, yes boolean) returns void language plpgsql security definer set search_path = '' as $$ declare c record; begin select * into c from private.talk_of(k); if c.kind = 'g' then update public.space_members set muted = yes where space = c.x and person = (select auth.uid()); end if; end $$;
create function public.chat_muted(k text) returns boolean language sql stable security definer set search_path = '' as $$ select coalesce(m.muted, s.kind in ('campus', 'college', 'department', 'alumni')) from private.talk_of(k) c join public.space_members m on m.space = c.x and m.person = (select auth.uid()) join public.spaces s on s.id = m.space where c.kind = 'g' $$;
create function public.chat_prefs(show_ticks boolean default null, show_here boolean default null) returns jsonb language plpgsql security definer set search_path = '' as $$
declare p public.profiles; begin update public.profiles set ticks = coalesce(show_ticks, ticks), lastseen = coalesce(show_here, lastseen) where id = (select auth.uid()) returning * into p; return jsonb_build_object('ticks', p.ticks, 'here', p.lastseen); end $$;
-- A notification that reached a closed phone calls this. The nine letters are known only to that phone, and nothing comes back.
create function public.chat_tick(t text) returns void language plpgsql security definer set search_path = '' as $$
declare r record;
begin
  if t !~ '^[0-9a-f]{9}$' then return; end if;
  for r in update public.direct set got_at = now() where tick = t and got_at is null returning a, b loop perform private.poke('p.' || r.a || '.' || r.b); end loop;
  for r in update public.messages set got_at = now() where tick = t and got_at is null returning offer, buyer loop perform private.poke(r.offer || '.' || r.buyer); end loop;
end $$;

-- 200 messages an hour instead of 60: this is where people talk now.
do $$ declare f text; d text; begin
  foreach f in array array['private.check_message()', 'private.check_post()', 'public.dm_send(uuid, text, text)'] loop
    select pg_get_functiondef(f::regprocedure) into d; if position('>= 60 then' in d) = 0 then raise exception '% is not as expected', f; end if; execute replace(d, '>= 60 then', '>= 200 then');
  end loop;
end $$;

-- A held or reported group message shows its photo to the team too.
do $$ declare d text := pg_get_functiondef('public.held_list()'::regprocedure); begin if position('m.body, '''',' in d) = 0 then raise exception 'held_list is not as expected'; end if; execute replace(d, 'm.body, '''',', 'm.body, m.photo,'); end $$;

-- After a message: tell the other phones. Two people get their own line too, so that the number on the tab moves at once.
create function private.after_line() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if tg_table_name = 'direct' then perform private.poke('p.' || new.a || '.' || new.b); perform private.poke('u.' || case when new.sender = new.a then new.b else new.a end);
  elsif tg_table_name = 'messages' then perform private.poke(new.offer || '.' || new.buyer); perform private.poke('u.' || case when new.sender = new.buyer then new.seller else new.buyer end);
  elsif not new.hidden then
    perform private.poke('g.' || new.space);
    -- One notification until the person opens the group again, not one for every message.
    update public.space_members m set pushed = new.id from public.spaces s where s.id = m.space and m.space = new.space and m.person <> new.author and not coalesce(m.muted, s.kind in ('campus', 'college', 'department', 'alumni')) and m.pushed <= m.seen;
    if found then perform private.push_out('post', new.id::text, 0); end if;
  end if; return null;
end $$;
create trigger after_line after insert on public.direct for each row execute function private.after_line(); create trigger after_line after insert on public.messages for each row execute function private.after_line(); create trigger after_line after insert on public.posts for each row execute function private.after_line();
create function private.gone_reacts() returns trigger language plpgsql security definer set search_path = '' as $$ begin delete from public.reacts where kind = tg_argv[0] and msg = old.id; return null; end $$;
create trigger gone_reacts after delete on public.direct for each row execute function private.gone_reacts('p'); create trigger gone_reacts after delete on public.messages for each row execute function private.gone_reacts('o'); create trigger gone_reacts after delete on public.posts for each row execute function private.gone_reacts('g');

alter function public.push_job(text, text, integer) set schema private; alter function private.push_job(text, text, integer) rename to push_job_before_chat;
create function public.push_job(what text, row_id text, page integer) returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare j jsonb; t text;
begin
  if what = 'post' then return (select jsonb_build_object('title', s.name, 'body', split_part(q.by_name, ' ', 1) || ': ' || case when q.photo <> '' and q.body = 'Photo' then 'sent a photo' else left(q.body, 120) end, 'url', '#groups/' || s.id, 'tag', 'g.' || s.id, 'to', (select coalesce(jsonb_agg(jsonb_build_object('e', b.endpoint, 'k', b.p256dh, 'a', b.auth)), '[]') from public.push_subs b join public.space_members m on m.person = b.person where m.space = s.id and m.pushed = q.id)) from public.posts q join public.spaces s on s.id = q.space where q.id::text = row_id and not q.hidden); end if;
  j := private.push_job_before_chat(what, row_id, page); if j is null then return null; end if;
  if what = 'direct' then select tick into t from public.direct where id::text = row_id; elsif what = 'message' then select tick into t from public.messages where id::text = row_id; end if;
  return case when t is null then j else jsonb_set(j, '{url}', to_jsonb((j ->> 'url') || '/' || t)) end;
end $$;
revoke all on function public.push_job(text, text, integer), private.push_job_before_chat(text, text, integer) from public, anon, authenticated; grant execute on function public.push_job(text, text, integer) to service_role;

-- Photos in messages are private: only the people of that conversation open them.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('chat', 'chat', false, 3000000, array['image/jpeg']);
create function private.may_open_photo(f text) returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.direct d where d.photo = f and f <> '' and (select auth.uid()) in (d.a, d.b)) or exists (select 1 from public.messages d where d.photo = f and f <> '' and (select auth.uid()) in (d.buyer, d.seller)) or exists (select 1 from public.posts d where d.photo = f and f <> '' and ((not d.hidden and private.in_space(d.space)) or private.can('posts')))
$$;
create policy "send own chat photos" on storage.objects for insert to authenticated with check (bucket_id = 'chat' and (storage.foldername(name))[1] = (select auth.uid())::text and private.may_post());
create policy "open chat photos" on storage.objects for select to authenticated using (bucket_id = 'chat' and ((storage.foldername(name))[1] = (select auth.uid())::text or private.may_open_photo(name)));
create policy "delete own chat photos" on storage.objects for delete to authenticated using (bucket_id = 'chat' and (storage.foldername(name))[1] = (select auth.uid())::text);

revoke all on function private.line(text), private.poke(text), private.talk_of(text), private.room_lines(text, uuid, uuid, bigint, integer), private.got_all(uuid), private.see(text, uuid, uuid, uuid, text), private.read_time(), private.after_line(), private.gone_reacts(), private.may_open_photo(text) from public, anon, authenticated;
grant execute on function private.may_open_photo(text) to authenticated;
revoke all on function public.chat_open(text, boolean, bigint, text), public.chat_send(text, text, bigint, text, uuid), public.chat_edit(text, bigint, text), public.chat_undo(text, bigint), public.chat_react(text, bigint, text), public.chat_info(text, bigint), public.chat_list(), public.chat_unread(), public.chat_mute(text, boolean), public.chat_muted(text), public.chat_prefs(boolean, boolean), public.chat_tick(text) from public, anon;
grant execute on function public.chat_open(text, boolean, bigint, text), public.chat_send(text, text, bigint, text, uuid), public.chat_edit(text, bigint, text), public.chat_undo(text, bigint), public.chat_react(text, bigint, text), public.chat_info(text, bigint), public.chat_list(), public.chat_unread(), public.chat_mute(text, boolean), public.chat_muted(text), public.chat_prefs(boolean, boolean), public.chat_tick(text) to authenticated;
grant execute on function public.chat_tick(text) to anon;
