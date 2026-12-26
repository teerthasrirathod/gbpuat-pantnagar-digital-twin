-- Safety: no photos or videos in messages, groups and discussions; reports about a person; the team answers them.
drop policy "send own chat photos" on storage.objects;
drop policy "add own talk files" on storage.objects;
do $$ declare d text; begin
  d := pg_get_functiondef('public.chat_send(text, text, bigint, text, uuid)'::regprocedure); if position('if w = '''' then if f = ''''' in d) = 0 then raise exception 'chat_send is not as expected'; end if;
  execute replace(d, 'if w = '''' then if f = ''''', 'if f <> '''' then raise exception ''photos are off'' using errcode = ''22023''; end if; if w = '''' then if f = ''''');
  d := pg_get_functiondef('public.talk_say(text, text[], text, text, integer, uuid)'::regprocedure); if position('if w = '''' and n = 0 and u = ''''' in d) = 0 then raise exception 'talk_say is not as expected'; end if;
  execute replace(d, 'if w = '''' and n = 0 and u = ''''', 'if n > 0 then raise exception ''photos are off'' using errcode = ''22023''; end if; if w = '''' and n = 0 and u = ''''');
end $$;

create table public.person_reports (id bigint generated always as identity primary key, by uuid not null references public.profiles(id) on delete cascade, who uuid not null references public.profiles(id) on delete cascade, why text not null check (why in ('ragging', 'harassment', 'photos', 'money', 'fake', 'other')), body text not null default '' check (char_length(body) <= 500), state text not null default 'open' check (state in ('open', 'done', 'blocked')), created_at timestamptz not null default now(), closed_at timestamptz, closed_by uuid references public.profiles(id) on delete set null);
create unique index person_reports_open on public.person_reports (by, who) where state = 'open'; create index person_reports_who on public.person_reports (who); create index person_reports_closed_by on public.person_reports (closed_by);
alter table public.person_reports enable row level security; revoke all on public.person_reports from anon, authenticated;   -- functions only

-- A report also blocks, so that the person can stop writing at once.
create function public.person_report(other uuid, reason text, words text, block boolean) returns void language plpgsql security definer set search_path = '' as $$
declare me uuid := (select auth.uid());
begin
  if me is null or other is null or other = me or not exists (select 1 from public.profiles where id = other) then raise exception 'not allowed' using errcode = '42501'; end if;
  if (select count(*) from public.person_reports r where r.by = me and r.created_at > now() - interval '1 day') >= 10 then raise exception 'too many messages' using errcode = 'P0001'; end if;
  insert into public.person_reports (by, who, why, body) values (me, other, reason, left(btrim(coalesce(words, '')), 500)) on conflict (by, who) where state = 'open' do update set why = excluded.why, body = excluded.body, created_at = now();
  if block then insert into private.direct_blocks (by, who) values (me, other) on conflict do nothing; end if;
  perform private.tell_admins();
end $$;
-- A report about somebody on the team is seen by the owner only, and nobody sees a report about themselves (the owner included).
create function private.sees_report(r public.person_reports) returns boolean language sql stable security definer set search_path = '' as $$ select private.can('posts') and r.who <> (select auth.uid()) and (private.is_owner() or not exists (select 1 from public.team t where t.person = r.who)) $$;
create function public.reports_list() returns table (id bigint, who uuid, name text, line text, by_name text, why text, body text, created_at timestamptz, times integer) language sql stable security definer set search_path = '' as $$
  select r.id, r.who, p.name, private.line(p), b.name, r.why, r.body, r.created_at, (select count(distinct x.by)::int from public.person_reports x where x.who = r.who) from public.person_reports r join public.profiles p on p.id = r.who join public.profiles b on b.id = r.by where r.state = 'open' and private.sees_report(r) order by r.created_at limit 100 $$;
create function public.report_close(report bigint, block boolean) returns void language plpgsql security definer set search_path = '' as $$
declare r public.person_reports;
begin
  select * into r from public.person_reports x where x.id = report and x.state = 'open' for update; if r.id is null or not private.sees_report(r) then raise exception 'not allowed' using errcode = '42501'; end if;
  if block then if exists (select 1 from public.profiles where id = r.who and admin) then raise exception 'not allowed' using errcode = '42501'; end if; update public.profiles set blocked = true where id = r.who; end if;
  update public.person_reports set state = case when block then 'blocked' else 'done' end, closed_at = now(), closed_by = (select auth.uid()) where id = report;
  perform private.note(case when block then 'blocked after a report' else 'answered a report about' end, (select name from public.profiles where id = r.who));
end $$;
revoke all on function private.sees_report(public.person_reports) from public, anon, authenticated;
revoke all on function public.person_report(uuid, text, text, boolean), public.reports_list(), public.report_close(bigint, boolean) from public, anon;
grant execute on function public.person_report(uuid, text, text, boolean), public.reports_list(), public.report_close(bigint, boolean) to authenticated;
