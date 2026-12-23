-- People may register with an email address and a password, without a confirmation email.
-- Such an address is only claimed, not proven, so it never earns the university mark. A Google account does.
create or replace function private.add_profile() returns trigger language plpgsql security definer set search_path = '' as $$
begin
  insert into public.profiles (id, name, email, university_email)
  values (new.id, left(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', ''), 60), coalesce(new.email, ''),
    new.email_confirmed_at is not null and coalesce(new.raw_app_meta_data ->> 'provider', '') = 'google'
      and lower(coalesce(new.email, '')) ~ '@(gbpuat\.ac\.in|gbpuat-tech\.ac\.in)$')
  on conflict (id) do update set email = excluded.email, university_email = excluded.university_email;
  return new;
end $$;

-- Posting, messaging and reporting need a complete registration, checked here and not only in the app.
create or replace function private.may_post() returns boolean language sql stable security definer set search_path = '' as $$
  select exists (select 1 from public.profiles p where p.id = (select auth.uid()) and p.ready and not p.blocked
    and char_length(btrim(p.name)) >= 3 and p.college <> '' and p.year <> '')
$$;
