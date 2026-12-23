-- Notifications: about a new message, to the other person; and notices, written by an admin, to everybody.
-- A trigger hands the row's id to the "push" Edge Function, which asks the database what to send and to whom.
create extension if not exists pg_net;

-- The signing key is made by the function on first use and never leaves the server. The hook proves that a request comes from here.
create table private.push_config (one boolean primary key default true check (one), hook uuid not null default gen_random_uuid(), public_key text, private_key jsonb);
insert into private.push_config default values;

alter table public.profiles add column admin boolean not null default false;  -- set by hand; may send notices to everybody
create function private.is_admin() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.admin and not p.blocked)
$$;

-- One row for each phone that said yes. Only real push services are allowed as an address.
create table public.push_subs (
  endpoint text primary key check (char_length(endpoint) < 1000 and endpoint ~ '^https://(fcm\.googleapis\.com|[a-z0-9.-]+\.push\.apple\.com|[a-z0-9.-]+\.push\.services\.mozilla\.com|[a-z0-9.-]+\.notify\.windows\.com)/'),
  person uuid not null references public.profiles (id) on delete cascade,
  p256dh text not null check (p256dh ~ '^[A-Za-z0-9_-]{87}$'),
  auth text not null check (auth ~ '^[A-Za-z0-9_-]{22}$'),
  created_at timestamptz not null default now()
);
create index push_subs_person on public.push_subs (person, created_at);
alter table public.push_subs enable row level security;   -- no policies: reached only through the functions below
revoke all on public.push_subs from anon, authenticated;

-- A phone belongs to whoever is signed in on it now. Six phones for one person at most.
create function public.push_on(e text, k text, a text) returns void language plpgsql security definer set search_path = '' as $$
begin
  if (select auth.uid()) is null then raise exception 'sign in'; end if;
  delete from public.push_subs where endpoint = e;
  insert into public.push_subs (endpoint, person, p256dh, auth) values (e, (select auth.uid()), k, a);
  delete from public.push_subs where endpoint in (select endpoint from public.push_subs where person = (select auth.uid()) order by created_at desc offset 6);
end $$;
create function public.push_off(e text) returns void language sql security definer set search_path = '' as $$
  delete from public.push_subs where endpoint = e and person = (select auth.uid());
$$;
revoke all on function public.push_on(text, text, text), public.push_off(text) from public, anon;
grant execute on function public.push_on(text, text, text), public.push_off(text) to authenticated;

create table public.notices (
  id uuid primary key default gen_random_uuid(),
  title text not null check (char_length(btrim(title)) between 3 and 60),
  body text not null default '' check (char_length(body) <= 240),
  by uuid default auth.uid() references public.profiles (id) on delete set null,
  created_at timestamptz not null default now()
);
create index notices_new on public.notices (created_at desc);
create index notices_by on public.notices (by);
alter table public.notices enable row level security;
create policy "read notices" on public.notices for select to authenticated using (true);
create policy "admins write notices" on public.notices for insert to authenticated with check (private.is_admin());
create policy "admins delete notices" on public.notices for delete to authenticated using (private.is_admin());
revoke all on public.notices from anon, authenticated;
grant select (id, title, body, created_at), delete on public.notices to authenticated;
grant insert (title, body) on public.notices to authenticated;

-- Hands work to the Edge Function. A failure here must never stop a message from being saved.
create function private.push_out(what text, row_id text, page int) returns void language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(url := 'https://lhsrwymeehngiqusbvdp.supabase.co/functions/v1/push', body := jsonb_build_object('what', what, 'id', row_id, 'page', page),
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-hook', (select hook from private.push_config)), timeout_milliseconds := 20000);
exception when others then raise warning 'push: %', sqlerrm;
end $$;
create function private.push_message() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if exists (select 1 from public.push_subs where person = case when new.sender = new.buyer then new.seller else new.buyer end) then perform private.push_out('message', new.id::text, 0); end if;
  return null;
end $$;
create trigger push_message after insert on public.messages for each row execute function private.push_message();
create function private.push_notice() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.notices where created_at > now() - interval '1 day') > 3 then raise exception 'too many notices today' using errcode = 'P0001'; end if;
  for n in 0 .. ((select count(*) from public.push_subs) - 1) / 200 loop perform private.push_out('notice', new.id::text, n::int); end loop;
  return null;
end $$;
create trigger push_notice after insert on public.notices for each row execute function private.push_notice();

-- For the Edge Function only.
create function public.push_config() returns jsonb language sql security definer set search_path = '' as $$
  select jsonb_build_object('hook', hook, 'public', public_key, 'private', private_key) from private.push_config
$$;
create function public.push_set_key(pub text, priv jsonb) returns text language sql security definer set search_path = '' as $$
  update private.push_config set public_key = coalesce(public_key, pub), private_key = case when public_key is null then priv else private_key end where one returning public_key
$$;
-- What to show, where a tap leads, and the phones. The text of a message stays out of it: it would show on a locked screen.
create function public.push_job(what text, row_id text, page int) returns jsonb language sql stable security definer set search_path = '' as $$
  select case what
    when 'message' then (select jsonb_build_object('title', 'Message from ' || coalesce(nullif(p.name, ''), 'someone'), 'body', 'About: ' || o.title, 'url', '#chats/' || m.offer || '.' || m.buyer, 'tag', m.offer || '.' || m.buyer,
        'to', (select coalesce(jsonb_agg(jsonb_build_object('e', s.endpoint, 'k', s.p256dh, 'a', s.auth)), '[]') from public.push_subs s where s.person = case when m.sender = m.buyer then m.seller else m.buyer end))
      from public.messages m join public.offers o on o.id = m.offer join public.profiles p on p.id = m.sender where m.id::text = row_id)
    when 'notice' then (select jsonb_build_object('title', n.title, 'body', n.body, 'url', '#news', 'tag', n.id,
        'to', (select coalesce(jsonb_agg(jsonb_build_object('e', x.endpoint, 'k', x.p256dh, 'a', x.auth)), '[]') from (select * from public.push_subs order by endpoint limit 200 offset page * 200) x))
      from public.notices n where n.id::text = row_id)
  end
$$;
create function public.push_gone(list text[]) returns void language sql security definer set search_path = '' as $$ delete from public.push_subs where endpoint = any (list) $$;
revoke all on function public.push_config(), public.push_set_key(text, jsonb), public.push_job(text, text, int), public.push_gone(text[]) from public, anon, authenticated;
grant execute on function public.push_config(), public.push_set_key(text, jsonb), public.push_job(text, text, int), public.push_gone(text[]) to service_role;
revoke all on function private.push_out(text, text, int), private.push_message(), private.push_notice(), private.is_admin() from public, anon, authenticated;
grant execute on function private.is_admin() to authenticated;
