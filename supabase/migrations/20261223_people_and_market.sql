-- Pantnagar Campus: people, a shared market, private messages about an offer, and reports.
-- Access rules live here, not in the app: the app's key is public.

create schema if not exists private;
revoke all on schema private from anon, authenticated;

-- People -------------------------------------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  name text not null default '' check (char_length(name) <= 60),
  email text not null default '',
  university_email boolean not null default false,
  college text not null default '' check (char_length(college) <= 80),
  year text not null default '' check (char_length(year) <= 20),
  ready boolean not null default false,       -- has filled in name, college and year
  installed boolean not null default false,   -- has opened the installed app
  blocked boolean not null default false,     -- set by hand to stop someone from posting
  created_at timestamptz not null default now(),
  last_seen timestamptz not null default now()
);
comment on table public.profiles is 'One row per person who signed in. Each person can read and change only their own row.';
alter table public.profiles enable row level security;
create policy "read own profile" on public.profiles for select to authenticated using (id = (select auth.uid()));
create policy "change own profile" on public.profiles for update to authenticated using (id = (select auth.uid())) with check (id = (select auth.uid()));
revoke all on public.profiles from anon, authenticated;
grant select on public.profiles to authenticated;
grant update (name, college, year, ready, installed, last_seen) on public.profiles to authenticated;

create function private.add_profile() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name, email, university_email)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 60), coalesce(new.email, ''),
    new.email_confirmed_at is not null and lower(coalesce(new.email, '')) ~ '@(gbpuat\.ac\.in|gbpuat-tech\.ac\.in)$')
  on conflict (id) do update set email = excluded.email, university_email = excluded.university_email;
  return new;
end $$;
create trigger add_profile after insert or update of email, email_confirmed_at on auth.users for each row execute function private.add_profile();

create function private.may_post() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.ready and not p.blocked and p.name <> '')
$$;

-- Market -------------------------------------------------------------------------------------------------------
create table public.offers (
  id uuid primary key default gen_random_uuid(),
  owner uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  by_name text not null default '',
  kind text not null check (kind in ('skill', 'product', 'service')),
  title text not null check (char_length(btrim(title)) between 2 and 80),
  note text not null default '' check (char_length(note) <= 400),
  place text not null default '' check (char_length(place) <= 60),
  price numeric check (price between 0 and 1000000),
  unit text not null default 'all' check (unit in ('all', 'hour', 'each', 'gram', 'day')),
  photo text not null default '' check (photo = '' or photo ~ '^[0-9a-f-]{36}/[0-9a-z-]{1,60}\.jpg$'),
  open boolean not null default true,
  hidden boolean not null default false,      -- by three reports, or by hand
  created_at timestamptz not null default now()
);
create index offers_new on public.offers (created_at desc) where not hidden;
create index offers_owner on public.offers (owner);
alter table public.offers enable row level security;
create policy "read offers" on public.offers for select to authenticated using (not hidden or owner = (select auth.uid()));
create policy "add own offer" on public.offers for insert to authenticated with check (owner = (select auth.uid()) and private.may_post());
create policy "change own offer" on public.offers for update to authenticated using (owner = (select auth.uid())) with check (owner = (select auth.uid()) and private.may_post());
create policy "delete own offer" on public.offers for delete to authenticated using (owner = (select auth.uid()));
revoke all on public.offers from anon, authenticated;
grant select, delete on public.offers to authenticated;
grant insert (kind, title, note, place, price, unit, photo, open) on public.offers to authenticated;
grant update (kind, title, note, place, price, unit, photo, open) on public.offers to authenticated;

create function private.check_offer() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  select name into new.by_name from public.profiles where id = new.owner;
  if new.title || ' ' || new.note || ' ' || new.place ~ '(^|[^0-9])[6-9]([ -]?[0-9]){9}([^0-9]|$)' then raise exception 'phone number in offer' using errcode = 'P0001'; end if;
  if new.photo <> '' and split_part(new.photo, '/', 1) <> new.owner::text then raise exception 'not your photo' using errcode = 'P0001'; end if;
  if tg_op = 'INSERT' and (select count(*) from public.offers where owner = new.owner and created_at > now() - interval '1 day') >= 15 then raise exception 'too many offers today' using errcode = 'P0001'; end if;
  return new;
end $$;
create trigger check_offer before insert or update of title, note, place, photo on public.offers for each row execute function private.check_offer();

-- Messages: one conversation for each offer and each person who asks about it ----------------------------------
create table public.messages (
  id bigint generated always as identity primary key,
  offer uuid not null references public.offers (id) on delete cascade,
  buyer uuid not null references public.profiles (id) on delete cascade,
  seller uuid not null references public.profiles (id) on delete cascade,
  sender uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  buyer_name text not null default '',
  body text not null check (char_length(btrim(body)) between 1 and 500),
  read boolean not null default false,
  created_at timestamptz not null default now()
);
create index messages_buyer on public.messages (buyer, id desc);
create index messages_seller on public.messages (seller, id desc);
create index messages_talk on public.messages (offer, buyer, id);
create index messages_sender on public.messages (sender, created_at desc);
alter table public.messages enable row level security;
create policy "read own messages" on public.messages for select to authenticated using ((select auth.uid()) in (buyer, seller));
create policy "write a message" on public.messages for insert to authenticated with check (sender = (select auth.uid()) and (select auth.uid()) in (buyer, seller) and private.may_post());
create policy "mark as read" on public.messages for update to authenticated using ((select auth.uid()) in (buyer, seller) and sender <> (select auth.uid())) with check ((select auth.uid()) in (buyer, seller));
revoke all on public.messages from anon, authenticated;
grant select on public.messages to authenticated;
grant insert (offer, buyer, body) on public.messages to authenticated;
grant update (read) on public.messages to authenticated;

create function private.check_message() returns trigger language plpgsql security definer set search_path = '' as $$
declare o public.offers;
begin
  select * into o from public.offers where id = new.offer;
  if o.id is null then raise exception 'offer is gone' using errcode = 'P0001'; end if;
  new.seller := o.owner;
  if new.buyer = o.owner then raise exception 'this is your own offer' using errcode = 'P0001'; end if;
  -- The seller can only answer; only the buyer can begin, and only about an offer that can be seen.
  if new.sender = o.owner then
    if not exists (select 1 from public.messages m where m.offer = new.offer and m.buyer = new.buyer) then raise exception 'nobody asked' using errcode = 'P0001'; end if;
  elsif new.sender = new.buyer then
    if o.hidden then raise exception 'offer is gone' using errcode = 'P0001'; end if;
  else raise exception 'not your conversation' using errcode = 'P0001'; end if;
  if (select count(*) from public.messages m where m.sender = new.sender and m.created_at > now() - interval '1 hour') >= 60 then raise exception 'too many messages' using errcode = 'P0001'; end if;
  select name into new.buyer_name from public.profiles where id = new.buyer;
  new.read := false;
  return new;
end $$;
create trigger check_message before insert on public.messages for each row execute function private.check_message();

-- Reports: three different people hide an offer until someone looks at it -------------------------------------
create table public.reports (
  offer uuid not null references public.offers (id) on delete cascade,
  reporter uuid not null default auth.uid() references public.profiles (id) on delete cascade,
  reason text not null default '' check (char_length(reason) <= 200),
  created_at timestamptz not null default now(),
  primary key (offer, reporter)
);
create index reports_reporter on public.reports (reporter);
alter table public.reports enable row level security;
create policy "report an offer" on public.reports for insert to authenticated with check (reporter = (select auth.uid()) and private.may_post());
revoke all on public.reports from anon, authenticated;
grant insert (offer, reason) on public.reports to authenticated;
create function private.after_report() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (select count(*) from public.reports where offer = new.offer) >= 3 then update public.offers set hidden = true where id = new.offer; end if;
  return null;
end $$;
create trigger after_report after insert on public.reports for each row execute function private.after_report();

-- A person can delete their account and everything in it --------------------------------------------------------
create function public.delete_me() returns void language sql security definer set search_path = '' as $$
  delete from auth.users where id = (select auth.uid());
$$;
revoke all on function public.delete_me() from public, anon;
grant execute on function public.delete_me() to authenticated;

grant usage on schema private to authenticated;
revoke all on all functions in schema private from public, anon, authenticated;
grant execute on function private.may_post() to authenticated;

-- Photos of offers ----------------------------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values ('offers', 'offers', true, 400000, array['image/jpeg']);
create policy "add own photo" on storage.objects for insert to authenticated with check (bucket_id = 'offers' and (storage.foldername(name))[1] = (select auth.uid())::text and private.may_post());
create policy "see own photos" on storage.objects for select to authenticated using (bucket_id = 'offers' and (storage.foldername(name))[1] = (select auth.uid())::text);
create policy "delete own photo" on storage.objects for delete to authenticated using (bucket_id = 'offers' and (storage.foldername(name))[1] = (select auth.uid())::text);
