-- A survey can go only to the people who use Campus Market: who put something up, or wrote about an offer. {"market": true}
create or replace function private.fits(p public.profiles, a jsonb) returns boolean language sql stable set search_path = '' as $$
  select p.ready and not p.blocked and (coalesce(a -> 'roles', '[]') = '[]' or a -> 'roles' ? p.role) and (coalesce(a ->> 'college', '') = '' or a ->> 'college' = p.college)
    and (coalesce(a ->> 'market', '') <> 'true' or exists (select 1 from public.offers o where o.owner = p.id) or exists (select 1 from public.messages m where p.id in (m.buyer, m.seller)))
$$;
