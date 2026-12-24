-- Wanted: a person says what they want made or done, others send an offer with a price and days, and the person picks one.
-- It is a row in public.offers of the kind 'want', so photos, held words, reports, names and messages work as for any offer.
-- For a want, `price` is the most the person wants to pay, or empty.
alter table public.offers drop constraint offers_kind_check, add constraint offers_kind_check check (kind in ('skill', 'product', 'service', 'want'));
alter table public.offers add column need_by date, add column bids int not null default 0;   -- `bids` is counted here, never by the app
grant insert (need_by), update (need_by) on public.offers to authenticated;

create table public.bids (
  want uuid not null references public.offers (id) on delete cascade,
  bidder uuid not null references public.profiles (id) on delete cascade,
  by_name text not null default '',
  price numeric not null check (price between 0 and 1000000),
  days int not null check (days between 1 and 365),
  note text not null default '' check (char_length(note) <= 300),
  picked boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (want, bidder)
);
create index bids_bidder on public.bids (bidder, created_at desc);
alter table public.bids enable row level security;
-- An offer is seen by the person who made it and the person who asked. Everyone else sees only how many there are.
create policy "read bids" on public.bids for select to authenticated using (bidder = (select auth.uid()) or exists (select 1 from public.offers o where o.id = want and o.owner = (select auth.uid())));
create policy "take back own bid" on public.bids for delete to authenticated using (bidder = (select auth.uid()) and not picked);
revoke all on public.bids from anon, authenticated;
grant select, delete on public.bids to authenticated;   -- written only through the functions below

create function private.count_bids() returns trigger language plpgsql security definer set search_path = '' as $$
declare w uuid := case when tg_op = 'DELETE' then old.want else new.want end;
begin update public.offers set bids = (select count(*) from public.bids b where b.want = w) where id = w; return null; end $$;
create trigger count_bids after insert or delete on public.bids for each row execute function private.count_bids();

-- A want stays a want, and opening it again forgets who was picked.
create function private.check_want() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  if (old.kind = 'want') <> (new.kind = 'want') then raise exception 'kind cannot change' using errcode = 'P0001'; end if;
  if new.kind = 'want' and new.open and not old.open then update public.bids set picked = false where want = new.id and picked; end if;
  return new;
end $$;
create trigger check_want before update of kind, open on public.offers for each row execute function private.check_want();

create function private.bid_words(price numeric, days int) returns text language sql immutable set search_path = '' as $$
  select case when price = 0 then 'free' else '₹' || trim_scale(price)::text end || ', ready in ' || days || case when days = 1 then ' day' else ' days' end
$$;

-- Send an offer, or change it. It also opens the conversation, so the other person gets a message and a notification.
create function public.make_bid(w uuid, amount numeric, in_days int, words text) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); o public.offers; again boolean; t text := btrim(coalesce(words, ''));
begin
  if me is null or not private.may_post() then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into o from public.offers where id = w and kind = 'want' for update;
  if o.id is null or o.hidden then raise exception 'offer is gone' using errcode = 'P0001'; end if;
  if o.owner = me then raise exception 'this is your own offer' using errcode = 'P0001'; end if;
  if not o.open then raise exception 'want is closed' using errcode = 'P0001'; end if;
  if private.unfit(t) then raise exception 'unfit words' using errcode = 'P0001'; end if;
  again := exists (select 1 from public.bids b where b.want = w and b.bidder = me);
  if not again and (select count(*) from public.bids b where b.bidder = me and b.created_at > now() - interval '1 day') >= 30 then raise exception 'too many bids' using errcode = 'P0001'; end if;
  insert into public.bids (want, bidder, by_name, price, days, note) values (w, me, (select p.name from public.profiles p where p.id = me), amount, in_days, t)
    on conflict (want, bidder) do update set by_name = excluded.by_name, price = excluded.price, days = excluded.days, note = excluded.note, created_at = now();
  insert into public.messages (offer, buyer, sender, body) values (w, me, me, case when again then 'My new offer: ' else 'My offer: ' end || private.bid_words(amount, in_days) || '.' || case when t = '' then '' else E'\n' || t end);
end $$;

-- The person who asked picks one offer. The want closes and the picked person is told.
create function public.pick_bid(w uuid, who uuid) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid()); o public.offers; b public.bids;
begin
  if me is null or not private.may_post() then raise exception 'not allowed' using errcode = '42501'; end if;
  select * into o from public.offers where id = w and kind = 'want' and owner = me for update;
  if o.id is null then raise exception 'not allowed' using errcode = '42501'; end if;
  if not o.open then raise exception 'want is closed' using errcode = 'P0001'; end if;
  select * into b from public.bids where want = w and bidder = who;
  if b.want is null then raise exception 'bid is gone' using errcode = 'P0001'; end if;
  update public.offers set open = false where id = w;
  update public.bids set picked = (bidder = who) where want = w;
  insert into public.messages (offer, buyer, sender, body) values (w, who, me, 'I pick your offer: ' || private.bid_words(b.price, b.days) || '. Let us settle the details here.');
end $$;

create function private.bid_names() returns trigger language plpgsql security definer set search_path = '' as $$
begin update public.bids set by_name = new.name where bidder = new.id and by_name <> new.name; return null; end $$;
create trigger bid_names after update of name on public.profiles for each row when (old.name is distinct from new.name) execute function private.bid_names();

revoke all on function public.make_bid(uuid, numeric, int, text), public.pick_bid(uuid, uuid) from public, anon;
grant execute on function public.make_bid(uuid, numeric, int, text), public.pick_bid(uuid, uuid) to authenticated;
revoke all on function private.count_bids(), private.check_want(), private.bid_words(numeric, int), private.bid_names() from public, anon, authenticated;
