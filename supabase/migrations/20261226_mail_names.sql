-- The name in somebody's email, in small letters under the name they chose. Only for people who logged in with Google: an address typed by hand may be anybody's.
-- Never the address: the part after @ is left out, and so are all digits (birth years, phone and student numbers). Phone accounts and number-only addresses give nothing.
create function private.mail_name(a text) returns text language sql immutable set search_path = '' as $$
  select case when length(regexp_replace(t, '[^a-z]', '', 'g')) >= 3 then left(t, 40) else '' end from (select btrim(regexp_replace(regexp_replace(lower(split_part(split_part(coalesce(a, ''), '@', 1), '+', 1)), '[^a-z]+', ' ', 'g'), '\s+', ' ', 'g')) t) x $$;
create function public.mail_names(who uuid[]) returns table (id uuid, mail text) language sql stable security definer set search_path = '' as $$
  select p.id, private.mail_name(u.email) from public.profiles p join auth.users u on u.id = p.id
  where private.may_post() and p.id = any (who[1:200]) and p.ready and not p.blocked and (u.raw_app_meta_data ->> 'provider' = 'google' or coalesce(u.raw_app_meta_data -> 'providers', '[]'::jsonb) ? 'google') and private.mail_name(u.email) <> '' $$;
revoke all on function private.mail_name(text), public.mail_names(uuid[]) from public, anon, authenticated; grant execute on function public.mail_names(uuid[]) to authenticated;
