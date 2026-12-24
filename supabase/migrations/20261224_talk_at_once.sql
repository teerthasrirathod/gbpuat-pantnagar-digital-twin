-- Photos, reels and links appear at once, like words do. Only a post with a held word waits for an admin.
create or replace function public.talk_say(words text, pics text[], url text, place text, year int, reply_to uuid) returns uuid language plpgsql security definer set search_path = '' as $$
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
    values (me, w, coalesce(pics, '{}'), u, case when n > 0 or u <> '' then btrim(place) else '' end, case when n > 0 or u <> '' then year end, not private.unfit(w || ' ' || coalesce(place, '')) or private.is_admin()) returning id into made;
  return made;
end $$;
